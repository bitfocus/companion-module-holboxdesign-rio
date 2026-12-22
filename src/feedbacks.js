const { choices, stripState, plateGroupNames, AUTOPLAY } = require('./choices')

const ORANGE = 0xf97948
const GREEN = 0x1f8a3e
const RED = 0xc0392b
const YELLOW = 0xc99a06
const BLUE = 0x1e5fb3
const VIOLET = 0x7b3fc4 // a monitor watches this cell (Monitor button)
const BLACK = 0x000000
const WHITE = 0xffffff
const DIM = 0x9aa0a6 // media name on a cell that is not playing
const EMPTY = 0x5f6368 // empty cell

module.exports = function (self) {
	const C = choices(self)
	const st = () => self.state
	const dd = (id, label, list, def) => ({
		type: 'dropdown',
		id,
		label,
		choices: list,
		default: def ?? (list[0] && list[0].id) ?? '1',
		allowCustom: true,
		// an expression (e.g. $(local:layer) on the Media button) may give a number not in the list yet
		allowInvalidValues: true,
	})
	const layer = (n) => st() && st().layers.find((l) => String(l.n) === String(n))
	// an element of the Plate: by id (what the dropdown sends), name, or place in the list
	const plateItem = (ref) => {
		const L = (st() && st().plate && st().plate.items) || []
		const r = String(ref ?? '').trim()
		return L.find((x) => x.id === r) || L.find((x) => x.name === r) || L.find((x) => String(x.n) === r) || null
	}
	// a look of the Plate: by id (what the dropdown sends), name, or place in the list
	const plateLook = (ref) => {
		const L = (st() && st().plate && st().plate.looks) || []
		const r = String(ref ?? '').trim()
		return L.find((x) => x.id === r) || L.find((x) => x.name === r) || L.find((x) => String(x.n) === r) || null
	}
	// a group of the Plate (Rio 0.7.8): its elements, by group name or place among the groups
	const plateGroupItems = (ref) => {
		const L = (st() && st().plate && st().plate.items) || []
		const names = plateGroupNames(st())
		const r = String(ref ?? '').trim()
		const g =
			names.find((x) => x === r) ||
			names.find((x) => x.toLowerCase() === r.toLowerCase()) ||
			(/^\d+$/.test(r) ? names[Number(r) - 1] : undefined)
		return g ? L.filter((x) => x.group === g) : []
	}
	const bool = (name, defaultStyle, options, fn) => ({
		type: 'boolean',
		name,
		defaultStyle,
		options,
		callback: (fb) => !!(st() && fn(fb.options)),
	})

	self.setFeedbackDefinitions({
		// Rio 0.7.5: the look of the Media button — blue in the Preview, green on air, black when not
		// playing; the media name written on the button (cells of /rio/status)
		// 1.2.0 (review of 1.1.0, M2): the three looks below are advanced feedbacks, discouraged by
		// Companion. The presets now use boolean feedbacks (own style, invertible) plus value feedbacks
		// read through a local variable of the button. The old ones stay for the buttons already placed
		// with 1.1.0 (an upgrade script cannot turn one feedback into several), at the end of the list.
		media_state: {
			type: 'advanced',
			name: 'Deck: media look (layer × column) — buttons placed with 1.1.0',
			sortName: 'zz Deck: media look',
			description:
				'Kept for Media buttons placed with module 1.1.0. Drop the Media preset again to use the new feedbacks (media on air, in the Preview, media name).',
			affectedProperties: ['text', 'color', 'bgcolor'],
			options: [
				dd('layer', 'Layer', C.layers),
				dd('column', 'Column', C.columns),
				{ type: 'colorpicker', id: 'program', label: 'On air (program)', default: GREEN },
				{ type: 'colorpicker', id: 'preview', label: 'In the Preview', default: BLUE },
				{ type: 'colorpicker', id: 'idle', label: 'Not playing', default: BLACK },
				{ type: 'checkbox', id: 'name', label: 'Write the media name on the button', default: true },
				{
					type: 'dropdown',
					id: 'press',
					label: 'Mark on the button (what a press does)',
					default: 'play',
					allowInvalidValues: true,
					choices: [
						{ id: 'play', label: 'None (play now)' },
						{ id: 'preview', label: 'PV (Preview)' },
						{ id: 'next', label: 'NEXT (next loop start)' },
					],
				},
			],
			callback: (fb) => {
				const s = st()
				if (!s) return {}
				const o = fb.options
				const l = String(o.layer).trim()
				const c = parseInt(o.column, 10)
				const L = layer(l)
				// a Preview / next-loop button is marked on its first line: PV, NEXT
				const p = String(o.press ?? '')
					.trim()
					.toLowerCase()
				const mark = p === 'preview' ? 'PV\n' : p === 'next' ? 'NEXT\n' : ''
				const onAir = !!(L && L.playing && String(L.column) === String(c))
				const inPv = (s.preview || []).some((p) => String(p.layer) === l && String(p.column) === String(c))
				const r = { bgcolor: onAir ? o.program : inPv ? o.preview : o.idle, color: onAir || inPv ? WHITE : DIM }
				if (o.name) {
					if (L && Array.isArray(L.cells)) {
						const name = c >= 1 ? L.cells[c - 1] : ''
						if (name) r.text = mark + name
						else {
							r.text = mark + '—'
							r.color = EMPTY
						}
					} else {
						// Rio before 0.7.5 (no names), or a layer that does not exist
						if (L) self.needs('0.7.5', 'Media button: the media name')
						r.text = `${mark}L${l}·C${o.column}`
					}
				}
				return r
			},
		},
		// Rio 0.7.5: the look of the Monitor button — violet while this monitor watches this cell
		monitor_state: {
			type: 'advanced',
			name: 'Monitor: look (monitor × layer × column) — buttons placed with 1.1.0',
			sortName: 'zz Monitor: look',
			description:
				'Kept for Monitor buttons placed with module 1.1.0. Drop the Monitor preset again to use the new feedbacks.',
			affectedProperties: ['text', 'color', 'bgcolor'],
			options: [
				dd('monitor', 'Monitor', C.monitors),
				dd('layer', 'Layer', C.layers),
				dd('column', 'Column', C.columns),
				{ type: 'colorpicker', id: 'on', label: 'Watched by the monitor', default: VIOLET },
				{ type: 'colorpicker', id: 'idle', label: 'Not watched', default: BLACK },
				{ type: 'checkbox', id: 'name', label: 'Write the media name on the button', default: true },
			],
			callback: (fb) => {
				const s = st()
				if (!s) return {}
				const o = fb.options
				const l = String(o.layer).trim()
				const c = parseInt(o.column, 10)
				const M = (s.monitors || []).find((m) => String(m.n) === String(o.monitor).trim())
				const on = !!(M && M.watch === 'cell' && String(M.layer) === l && M.column === c)
				const r = { bgcolor: on ? o.on : o.idle, color: on ? WHITE : DIM }
				if (o.name) {
					const L = layer(l)
					const name = L && Array.isArray(L.cells) && c >= 1 ? L.cells[c - 1] : ''
					r.text = `M${o.monitor}\n${name || `L${l}·C${o.column}`}`
					if (L && Array.isArray(L.cells) && !name) r.color = EMPTY
				}
				return r
			},
		},
		// Rio 0.7.5: which PDF a PDF button turns — its name under the arrow (layer × column; 0 = the PDF on screen)
		pdf_look: {
			type: 'advanced',
			name: 'PDF: name on the button (layer × column) — buttons placed with 1.1.0',
			sortName: 'zz PDF: name on the button',
			description:
				'Kept for PDF buttons placed with module 1.1.0. Drop the PDF preset again to use the new “PDF: name” feedback.',
			affectedProperties: ['text'],
			options: [
				dd(
					'layer',
					'Layer of the PDF (0 = the PDF on screen)',
					[{ id: '0', label: '0. The PDF on screen' }, ...C.layers],
					'0',
				),
				dd('column', 'Column of the PDF', [{ id: '0', label: '0. —' }, ...C.columns], '0'),
				{ type: 'textinput', id: 'label', label: 'First line', default: 'PDF ▶', useVariables: true },
			],
			callback: (fb) => {
				const s = st()
				if (!s) return {}
				const o = fb.options
				const l = parseInt(o.layer, 10) || 0
				const c = parseInt(o.column, 10) || 0
				if (!(l > 0 && c > 0)) return { text: o.label }
				const L = layer(l)
				const name = L && Array.isArray(L.cells) ? L.cells[c - 1] : ''
				return { text: `${o.label}\n${name || `L${l}·C${c}`}` }
			},
		},
		// ---- deck, monitors, PDF (1.2.0): boolean looks with a default style, names as values
		media_on_air: bool(
			'Deck: media on air (layer × column)',
			{ bgcolor: GREEN, color: WHITE },
			[dd('layer', 'Layer', C.layers), dd('column', 'Column', C.columns)],
			(o) => {
				const L = layer(String(o.layer).trim())
				return !!(L && L.playing && String(L.column) === String(parseInt(o.column, 10)))
			},
		),
		media_in_preview: bool(
			'Deck: media waiting in the Preview (layer × column)',
			{ bgcolor: BLUE, color: WHITE },
			[dd('layer', 'Layer', C.layers), dd('column', 'Column', C.columns)],
			(o) =>
				(st().preview || []).some(
					(p) => String(p.layer) === String(o.layer).trim() && String(p.column) === String(parseInt(o.column, 10)),
				),
		),
		media_empty: bool(
			'Deck: empty cell (layer × column, Rio 0.7.5)',
			{ color: EMPTY },
			[dd('layer', 'Layer', C.layers), dd('column', 'Column', C.columns)],
			(o) => {
				const L = layer(String(o.layer).trim())
				const c = parseInt(o.column, 10)
				return !!(L && Array.isArray(L.cells) && !(c >= 1 && L.cells[c - 1]))
			},
		),
		media_name: {
			type: 'value',
			name: 'Deck: media name (layer × column)',
			description:
				'The name of the media of this cell (— when empty), for a local variable of the button; “Mark” adds PV or NEXT on a first line (Rio 0.7.5; an older Rio gives L2·C3).',
			options: [
				dd('layer', 'Layer', C.layers),
				dd('column', 'Column', C.columns),
				{
					type: 'dropdown',
					id: 'press',
					label: 'Mark (what a press does)',
					default: 'play',
					allowInvalidValues: true,
					choices: [
						{ id: 'play', label: 'None (play now)' },
						{ id: 'preview', label: 'PV (Preview)' },
						{ id: 'next', label: 'NEXT (next loop start)' },
					],
				},
			],
			callback: (fb) => {
				if (!st()) return ''
				const o = fb.options
				const l = String(o.layer).trim()
				const c = parseInt(o.column, 10)
				const p = String(o.press ?? '')
					.trim()
					.toLowerCase()
				const mark = p === 'preview' ? 'PV\n' : p === 'next' ? 'NEXT\n' : ''
				const L = layer(l)
				if (!L || !Array.isArray(L.cells)) {
					if (L) self.needs('0.7.5', 'Media button: the media name')
					return `${mark}L${l}·C${o.column}`
				}
				return mark + ((c >= 1 && L.cells[c - 1]) || '—')
			},
		},
		monitor_watches: bool(
			'Monitor: watches this cell (monitor × layer × column, Rio 0.7.5)',
			{ bgcolor: VIOLET, color: WHITE },
			[dd('monitor', 'Monitor', C.monitors), dd('layer', 'Layer', C.layers), dd('column', 'Column', C.columns)],
			(o) => {
				const M = (st().monitors || []).find((m) => String(m.n) === String(o.monitor).trim())
				return !!(
					M &&
					M.watch === 'cell' &&
					String(M.layer) === String(o.layer).trim() &&
					M.column === parseInt(o.column, 10)
				)
			},
		),
		pdf_name: {
			type: 'value',
			name: 'PDF: name (layer × column)',
			description:
				'The name of the PDF of this deck cell, for a local variable of the button (empty for 0 = the PDF on screen, Rio 0.7.5).',
			options: [
				dd(
					'layer',
					'Layer of the PDF (0 = the PDF on screen)',
					[{ id: '0', label: '0. The PDF on screen' }, ...C.layers],
					'0',
				),
				dd('column', 'Column of the PDF', [{ id: '0', label: '0. —' }, ...C.columns], '0'),
			],
			callback: (fb) => {
				if (!st()) return ''
				const l = parseInt(fb.options.layer, 10) || 0
				const c = parseInt(fb.options.column, 10) || 0
				if (!(l > 0 && c > 0)) return ''
				const L = layer(l)
				return (L && Array.isArray(L.cells) && L.cells[c - 1]) || `L${l}·C${c}`
			},
		},
		connected: {
			type: 'boolean',
			name: 'Rio connected',
			defaultStyle: { bgcolor: GREEN, color: WHITE },
			options: [],
			callback: () => !!st(),
		},
		cue_running: bool('Cue: running', { bgcolor: GREEN, color: WHITE }, [dd('cue', 'Cue number', C.cues)], (o) =>
			st().go.running.includes(String(o.cue)),
		),
		cue_playhead: bool(
			'Cue: is the next GO (playhead)',
			{ bgcolor: ORANGE, color: BLACK },
			[dd('cue', 'Cue number', C.cues)],
			(o) => {
				const p = st().go.playhead
				return !!p && p.number === String(o.cue)
			},
		),
		layer_playing: bool(
			'Layer: something is playing',
			{ bgcolor: GREEN, color: WHITE },
			[dd('layer', 'Layer', C.layers)],
			(o) => {
				const L = layer(o.layer)
				return !!(L && L.playing)
			},
		),
		clip_playing: bool(
			'Deck: this clip is playing (layer × column)',
			{ bgcolor: GREEN, color: WHITE },
			[dd('layer', 'Layer', C.layers), dd('column', 'Column', C.columns)],
			(o) => {
				const L = layer(o.layer)
				return !!(L && L.playing && String(L.column) === String(o.column))
			},
		),
		layer_mute: bool('Layer: muted (M)', { bgcolor: RED, color: WHITE }, [dd('layer', 'Layer', C.layers)], (o) => {
			const L = layer(o.layer)
			return !!(L && L.mute)
		}),
		layer_solo: bool('Layer: solo (S)', { bgcolor: YELLOW, color: BLACK }, [dd('layer', 'Layer', C.layers)], (o) => {
			const L = layer(o.layer)
			return !!(L && L.solo)
		}),
		timeline_playing: bool(
			'Timeline: playing',
			{ bgcolor: GREEN, color: WHITE },
			[],
			() => !!(st().timeline && st().timeline.playing && !st().timeline.hold),
		),
		timeline_hold: bool(
			'Timeline: waiting for VALIDATE',
			{ bgcolor: ORANGE, color: BLACK },
			[],
			() => !!(st().timeline && st().timeline.hold),
		),
		audio_mute: bool(
			'Audio: strip muted',
			{ bgcolor: RED, color: WHITE },
			[dd('strip', 'Strip', C.strips, 'master')],
			(o) => {
				const s = stripState(st(), o.strip)
				return !!(s && s.mute)
			},
		),
		audio_pfl: bool(
			'Audio: strip in PFL',
			{ bgcolor: YELLOW, color: BLACK },
			[
				dd(
					'strip',
					'Strip',
					C.strips.filter((s) => s.id !== 'pfl'),
					'bus:1',
				),
			],
			(o) => {
				const s = stripState(st(), o.strip)
				return !!(s && s.pfl)
			},
		),
		clock_running: bool(
			'Stopwatch: running',
			{ bgcolor: GREEN, color: WHITE },
			[dd('clock', 'Stopwatch source', C.clocks)],
			(o) => {
				const c = st().clocks.find((x) => String(x.n) === String(o.clock))
				return !!(c && c.running)
			},
		),
		clock_ended: bool(
			'Stopwatch: countdown finished',
			{ bgcolor: RED, color: WHITE },
			[dd('clock', 'Stopwatch source', C.clocks)],
			(o) => {
				const c = st().clocks.find((x) => String(x.n) === String(o.clock))
				return !!(c && c.ended)
			},
		),
		layer_live_only: bool(
			'Layer: live only (cues ignore it, Rio 0.7.2)',
			{ bgcolor: YELLOW, color: BLACK },
			[dd('layer', 'Layer', C.layers)],
			(o) => {
				const L = layer(o.layer)
				return !!(L && L.exclude)
			},
		),
		layer_autoplay: bool(
			'Layer: autoplay is (Rio 0.7.9)',
			{ bgcolor: BLUE, color: WHITE },
			[
				dd('layer', 'Layer', C.layers),
				{
					type: 'dropdown',
					id: 'play',
					label: 'Autoplay',
					choices: AUTOPLAY,
					default: 'next',
					disableAutoExpression: true,
				},
			],
			(o) => {
				const L = layer(o.layer)
				return !!(L && (L.autoplay || 'clip') === o.play)
			},
		),
		layer_fx_on: bool(
			'Layer: video effect on (Rio 0.7.9)',
			{ bgcolor: GREEN, color: WHITE },
			[dd('lfx', 'Video effect (layer › effect)', C.layerFx)],
			(o) => {
				const [l, k] = String(o.lfx || '').split(':')
				const x = ((layer(l) || {}).fx || []).find((f) => String(f.n) === String(k))
				return !!(x && x.on)
			},
		),
		// ---- Preview (Rio 0.7: one entry per previewed layer)
		preview_any: bool(
			'Preview: something waits in the Preview',
			{ bgcolor: ORANGE, color: BLACK },
			[],
			() => !!(st().preview && st().preview.length),
		),
		preview_layer: bool(
			'Preview: something waits on this layer',
			{ bgcolor: ORANGE, color: BLACK },
			[dd('layer', 'Layer', C.layers)],
			(o) => !!(st().preview || []).some((p) => String(p.layer) === String(o.layer)),
		),
		preview_clip: bool(
			'Preview: this clip waits in the Preview (layer × column)',
			{ bgcolor: ORANGE, color: BLACK },
			[dd('layer', 'Layer', C.layers), dd('column', 'Column', C.columns)],
			(o) =>
				!!(st().preview || []).some(
					(p) => String(p.layer) === String(o.layer) && String(p.column) === String(o.column),
				),
		),
		audio_fx_on: bool(
			'Audio: effect on (Rio 0.7.2)',
			{ bgcolor: GREEN, color: WHITE },
			[dd('fx', 'Audio effect', C.effects)],
			(o) => {
				const x = (st().audio.effects || []).find((e) => String(e.n) === String(o.fx))
				return !!(x && x.on)
			},
		),
		output_open: bool(
			'Video outputs: this output is open (Rio 0.7.2)',
			{ bgcolor: BLUE, color: WHITE },
			[dd('output', 'Output', C.outputs)],
			(o) => {
				const x = (st().outputList || []).find((e) => String(e.n) === String(o.output))
				return !!(x && x.open)
			},
		),
		outputs_on: bool('Video outputs started', { bgcolor: BLUE, color: WHITE }, [], () => !!st().outputs),
		// ---- speed and tempo: speed not ×1, TAP flashing on the beat (deck, or the Plate's own tempo)
		speed_changed: bool(
			'Speed: not ×1 (deck or Plate)',
			{ bgcolor: ORANGE, color: BLACK },
			[
				{
					type: 'dropdown',
					id: 'what',
					label: 'Speed of',
					default: 'deck',
					disableAutoExpression: true,
					choices: [
						{ id: 'deck', label: 'The deck (global speed)' },
						{ id: 'plate', label: 'The Plate (Rio 0.7.6)' },
					],
				},
			],
			(o) => {
				const v = o.what === 'plate' ? st().plate && st().plate.speed : st().speed
				return v !== undefined && v !== null && Math.abs(Number(v) - 1) > 1e-3
			},
		),
		bpm_beat: bool(
			'Tempo: flash on each beat (TAP)',
			{ bgcolor: ORANGE, color: BLACK },
			[
				{
					type: 'dropdown',
					id: 'what',
					label: 'Tempo of',
					default: 'deck',
					disableAutoExpression: true,
					choices: [
						{ id: 'deck', label: 'The deck' },
						{ id: 'plate', label: 'The Plate (Rio 0.7.6)' },
					],
				},
			],
			(o) => !!(self.beatFlash && self.beatFlash[o.what === 'plate' ? 'plate' : 'deck']),
		),
		// ---- Plate (Rio 0.7.6)
		plate_pending: bool(
			'Plate: changes waiting to be sent live',
			{ bgcolor: ORANGE, color: BLACK },
			[{ type: 'checkbox', id: 'blink', label: 'Blink', default: true }],
			(o) => !!(st().plate && st().plate.pending > 0 && (!o.blink || self.blinkOn)),
		),
		plate_direct: bool(
			'Plate: Direct on',
			{ bgcolor: RED, color: WHITE },
			[],
			() => !!(st().plate && st().plate.direct),
		),
		plate_item_hidden: bool(
			'Plate: element hidden (eye)',
			{ bgcolor: RED, color: WHITE },
			[dd('item', 'Element', C.plateItems)],
			(o) => {
				const x = plateItem(o.item)
				return !!(x && !x.visible && !x.faded)
			},
		),
		plate_item_faded: bool(
			'Plate: element faded out (F)',
			{ bgcolor: ORANGE, color: BLACK },
			[dd('item', 'Element', C.plateItems)],
			(o) => {
				const x = plateItem(o.item)
				return !!(x && !x.visible && x.faded)
			},
		),
		// Rio 0.7.7: looks of the Plate
		plate_look_live: bool(
			'Plate: look on air',
			{ bgcolor: GREEN, color: WHITE },
			[dd('look', 'Look', C.plateLooks)],
			(o) => {
				const x = plateLook(o.look)
				return !!(x && st().plate.liveLook === x.id)
			},
		),
		plate_look_prep: bool(
			'Plate: look loaded in the preparation',
			{ bgcolor: BLUE, color: WHITE },
			[dd('look', 'Look', C.plateLooks)],
			(o) => {
				const x = plateLook(o.look)
				return !!(x && st().plate.look === x.id)
			},
		),
		// Rio 0.7.9: the look shown in the Preview of the Plate
		plate_look_preview: bool(
			'Plate: look shown in the Preview',
			{ bgcolor: 0x7a3db8, color: WHITE },
			[dd('look', 'Look', C.plateLooks)],
			(o) => {
				const x = plateLook(o.look)
				return !!(x && st().plate.preview === x.id)
			},
		),
		plate_look_name: {
			type: 'value',
			name: 'Plate: name of a look',
			description:
				'The current name of the look (follows a rename in Rio), for a local variable of the button (Rio 0.7.7).',
			options: [dd('look', 'Look', C.plateLooks)],
			callback: (fb) => {
				if (!st()) return ''
				const x = plateLook(fb.options.look)
				return x ? x.name : '—'
			},
		},
		// Rio 0.7.8: groups of the Plate
		plate_group_hidden: bool(
			'Plate: whole group hidden',
			{ bgcolor: RED, color: WHITE },
			[dd('group', 'Group', C.plateGroups)],
			(o) => {
				const L = plateGroupItems(o.group)
				return L.length > 0 && L.every((x) => !x.visible)
			},
		),
		plate_group_name: {
			type: 'value',
			name: 'Plate: element shown in a group',
			description:
				'Name of the element shown in the group (several: joined by a comma; none: —), for a local variable of the button (Rio 0.7.8).',
			options: [dd('group', 'Group', C.plateGroups)],
			callback: (fb) => {
				if (!st()) return ''
				const L = plateGroupItems(fb.options.group)
				const on = L.filter((x) => x.visible)
				return on.length ? on.map((x) => x.name).join(', ') : '—'
			},
		},
		plate_item_name: {
			type: 'value',
			name: 'Plate: name of an element',
			description:
				'The current name of the element (follows a rename in Rio), for a local variable of the button (Rio 0.7.6).',
			options: [dd('item', 'Element', C.plateItems)],
			callback: (fb) => {
				if (!st()) return ''
				const x = plateItem(fb.options.item)
				return x ? x.name : '—'
			},
		},
		blackout: bool('Blackout on', { bgcolor: RED, color: WHITE }, [], () => !!st().blackout),
		ftb: bool('FTB on', { bgcolor: RED, color: WHITE }, [], () => !!st().ftb),
		paused: bool(
			'Cues / deck paused',
			{ bgcolor: ORANGE, color: BLACK },
			[
				{
					type: 'dropdown',
					id: 'what',
					label: 'What',
					default: 'cues',
					disableAutoExpression: true,
					choices: [
						{ id: 'cues', label: 'What the cues play' },
						{ id: 'clips', label: 'What the deck plays' },
					],
				},
			],
			(o) => !!(st().paused && st().paused[o.what]),
		),
	})
}

const { choices, stripState } = require('./choices')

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
		media_state: {
			type: 'advanced',
			name: 'Deck: media look (layer × column)',
			description:
				'Colour of the button: on air (program), waiting in the Preview, or not playing; the name of the media on the button (Rio 0.7.5).',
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
			name: 'Monitor: watches this cell (monitor × layer × column)',
			description: 'Violet while the monitor shows this deck cell; the name of the media on the button (Rio 0.7.5).',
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
			name: 'PDF: name of the PDF on the button (layer × column)',
			description: 'Writes the name of the PDF of this cell under the first line (nothing for 0 = the PDF on screen).',
			affectedProperties: ['text'],
			options: [
				dd(
					'layer',
					'Layer of the PDF (0 = the PDF on screen)',
					[{ id: '0', label: '0. The PDF on screen' }, ...C.layers],
					'0',
				),
				dd('column', 'Column of the PDF', [{ id: '0', label: '0. —' }, ...C.columns], '0'),
				{ type: 'textinput', id: 'label', label: 'First line', default: 'PDF ▶' },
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

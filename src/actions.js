const { choices, stripPath, stripState, ONOFF, AUTOPLAY } = require('./choices')

const pct = (v) => Math.max(0, Math.min(100, Number(v) || 0)) / 100
/** dB value for Rio's …/db addresses: at or below -60 dB = silence ('-inf'). */
const dbArg = (db) => (Number(db) <= -60 ? '-inf' : Math.round(Number(db) * 10) / 10)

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
	const num = (id, label, def, min, max, step = 1) => ({ type: 'number', id, label, default: def, min, max, step })
	// fixed choices: no expression mode (review L3)
	const onoff = {
		type: 'dropdown',
		id: 'mode',
		label: 'Mode',
		choices: ONOFF,
		default: 'toggle',
		disableAutoExpression: true,
	}
	// what a look button does (Rio 0.7.7)
	const lookMode = {
		type: 'dropdown',
		id: 'mode',
		label: 'On press',
		default: 'go',
		disableAutoExpression: true,
		choices: [
			{ id: 'go', label: 'Send live with the fade of the Plate' },
			{ id: 'cut', label: 'Send live, no fade' },
			{ id: 'load', label: 'Load in the preparation (send it later)' },
		],
	}
	// Rio 0.7.9: a look picked by its NUMBER (fixed in Rio, shown left of its name) — Play or Preview
	const lookModeNum = {
		...lookMode,
		choices: [...lookMode.choices, { id: 'preview', label: 'Show in the Preview of the Plate (again: hide it)' }],
	}
	const simple = (name, path) => ({ name, options: [], callback: (e, ctx) => self.send(path, undefined, ctx) })
	/** on / off / toggle from a known state, with a command that only toggles */
	const setToggle = (mode, isOn, path, ctx) => {
		if (mode === 'toggle' || (mode === 'on' && !isOn) || (mode === 'off' && isOn))
			return self.send(path, undefined, ctx)
	}

	self.setActionDefinitions({
		// ---- GO
		go: simple('GO', '/rio/go'),
		goback: simple('GO back (previous cue)', '/rio/goback'),
		gonext: simple('GO next (skip to the next cue)', '/rio/gonext'),
		panic: simple('PANIC! (everything fades out; twice: cut)', '/rio/panic'),
		ftb: simple('FTB (fade to black, again to come back)', '/rio/ftb'),
		blackout: simple('Blackout (outputs to black, players keep running)', '/rio/blackout'),
		cue_fire: {
			name: 'Cue: fire',
			options: [dd('cue', 'Cue number', C.cues)],
			callback: (e, ctx) => self.send(`/rio/cue/${encodeURIComponent(e.options.cue)}`, undefined, ctx),
		},
		cue_stop: {
			name: 'Cue: stop',
			options: [dd('cue', 'Cue number', C.cues)],
			callback: (e, ctx) => self.send(`/rio/cue/${encodeURIComponent(e.options.cue)}/stop`, undefined, ctx),
		},
		cue_select: {
			name: 'Cue: put the playhead on it, nothing starts (Rio 0.7.2)',
			options: [dd('cue', 'Cue number', C.topCues)],
			callback: (e, ctx) => {
				self.needs('0.7.2', 'Cue: put the playhead on it')
				return self.send(`/rio/cue/${encodeURIComponent(e.options.cue)}/select`, undefined, ctx)
			},
		},
		cues_pause: {
			name: 'Cues: pause / resume what they play',
			options: [onoff],
			callback: (e, ctx) =>
				self.send('/rio/cues/pause', e.options.mode === 'toggle' ? undefined : e.options.mode === 'on' ? 1 : 0, ctx),
		},
		cues_restart: simple('Cues: what they play, from the start', '/rio/cues/restart'),

		// ---- deck
		column: {
			name: 'Deck: play a column',
			options: [dd('column', 'Column', C.columns)],
			callback: (e, ctx) => self.send(`/rio/column/${e.options.column}`, undefined, ctx),
		},
		clip: {
			name: 'Deck: play a clip (layer × column)',
			options: [
				dd('layer', 'Layer', C.layers),
				dd('column', 'Column', C.columns),
				{
					type: 'dropdown',
					id: 'when',
					label: 'When',
					default: 'now',
					disableAutoExpression: true,
					choices: [
						{ id: 'now', label: 'Now' },
						{ id: 'next', label: 'At the next loop start (again: cancel, Rio 0.7.2)' },
					],
				},
			],
			callback: (e, ctx) => {
				if (e.options.when === 'next') self.needs('0.7.2', 'Deck: a clip at the next loop start')
				return self.send(
					`/rio/layer/${e.options.layer}/clip/${e.options.column}${e.options.when === 'next' ? '/next' : ''}`,
					undefined,
					ctx,
				)
			},
		},
		// Rio 0.7.5: ONE button per media — layer and column set on the button (local variables of the preset)
		media: {
			name: 'Deck: media (layer × column)',
			description:
				'The media of a deck cell (deck shown in Rio). With the “Media” preset, set the layer and the column once in the local variables of the button.',
			options: [
				dd('layer', 'Layer', C.layers),
				dd('column', 'Column', C.columns),
				{
					type: 'dropdown',
					id: 'press',
					label: 'On press',
					default: 'play',
					// the Media preset gives it from its local variable $(local:press) (editable on a linked button)
					allowInvalidValues: true,
					choices: [
						{ id: 'play', label: 'Play now' },
						{ id: 'preview', label: 'Add to / remove from the Preview' },
						{ id: 'next', label: 'Play at the next loop start' },
					],
				},
			],
			callback: (e, ctx) => {
				const l = String(e.options.layer).trim()
				const c = String(e.options.column).trim()
				const press = String(e.options.press ?? 'play')
					.trim()
					.toLowerCase()
				if (press === 'preview') return self.send(`/rio/layer/${l}/preview/${c}`, undefined, ctx)
				if (press === 'next') {
					self.needs('0.7.2', 'Deck: a clip at the next loop start')
					return self.send(`/rio/layer/${l}/clip/${c}/next`, undefined, ctx)
				}
				return self.send(`/rio/layer/${l}/clip/${c}`, undefined, ctx)
			},
		},
		// Rio 0.7.5: a monitor of the control room watches a deck cell (camera live, or the media
		// in a loop) — never sent to the Preview or on air
		monitor: {
			name: 'Monitor: watch a cell (monitor × layer × column)',
			description:
				'The monitor shows what the cell holds: its live input, or its media in a loop, without sound. Nothing goes to the Preview or on air. Monitor 1 = the first monitor created in Rio.',
			options: [
				dd('monitor', 'Monitor', C.monitors),
				dd('layer', 'Layer', C.layers),
				dd('column', 'Column', C.columns),
			],
			callback: (e, ctx) => {
				if (self.state && !self.state.monitors) self.needs('0.7.5', 'Monitor button')
				const o = e.options
				return self.send(
					`/rio/monitor/${String(o.monitor).trim()}/cell/${String(o.layer).trim()}/${String(o.column).trim()}`,
					undefined,
					ctx,
				)
			},
		},
		deck: {
			name: 'Deck: show deck n',
			options: [num('deck', 'Deck', 1, 1, 64)],
			callback: (e, ctx) => self.send(`/rio/deck/${e.options.deck}`, undefined, ctx),
		},
		// Rio 0.7.9: scroll the deck shown in Rio (buttons, or the rotation of a Stream Deck + knob)
		deck_scroll: {
			name: 'Deck: scroll (columns or layers)',
			description:
				'Scrolls the deck shown in Rio, aligned on the grid: the layer headers stay on the left, the column headers on top.',
			options: [
				{
					type: 'dropdown',
					id: 'dir',
					label: 'Direction',
					default: 'right',
					disableAutoExpression: true,
					choices: [
						{ id: 'left', label: 'Columns: to the left' },
						{ id: 'right', label: 'Columns: to the right' },
						{ id: 'up', label: 'Layers: up' },
						{ id: 'down', label: 'Layers: down' },
					],
				},
				num('steps', 'Steps (columns or layers)', 1, 1, 64),
			],
			callback: (e, ctx) => {
				self.needs('0.7.9', 'Deck scroll')
				const n = Math.max(1, Math.round(Number(e.options.steps) || 1))
				self.send(`/rio/deck/scroll/${e.options.dir}`, n > 1 ? n : undefined, ctx)
			},
		},
		clips_pause: {
			name: 'Deck: pause / resume what it plays',
			options: [onoff],
			callback: (e, ctx) =>
				self.send('/rio/clips/pause', e.options.mode === 'toggle' ? undefined : e.options.mode === 'on' ? 1 : 0, ctx),
		},
		clips_restart: simple('Deck: what it plays, from the start', '/rio/clips/restart'),
		preview_cut: simple('Preview: CUT (every layer of the Preview on air)', '/rio/preview/cut'),
		preview_fade: simple('Preview: FADE (every layer of the Preview on air, layer fade)', '/rio/preview/fade'),
		// Rio 0.7: Preview with several layers
		preview_swap: {
			name: 'Preview: SWAP with what is on air (Rio 0.7)',
			options: [{ type: 'checkbox', id: 'fade', label: 'With the layer fade', default: false }],
			callback: (e, ctx) => self.send(e.options.fade ? '/rio/preview/swap/fade' : '/rio/preview/swap', undefined, ctx),
		},
		preview_clear: simple('Preview: clear (Rio 0.7)', '/rio/preview/clear'),
		preview_clip: {
			name: 'Preview: add / remove a clip (layer × column, Rio 0.7)',
			options: [dd('layer', 'Layer', C.layers), dd('column', 'Column', C.columns)],
			callback: (e, ctx) => self.send(`/rio/layer/${e.options.layer}/preview/${e.options.column}`, undefined, ctx),
		},

		// ---- layers
		layer_clear: {
			name: 'Layer: clear',
			options: [dd('layer', 'Layer', C.layers)],
			callback: (e, ctx) => self.send(`/rio/layer/${e.options.layer}/clear`, undefined, ctx),
		},
		layer_mute: {
			name: 'Layer: mute (M)',
			options: [dd('layer', 'Layer', C.layers), onoff],
			callback: (e, ctx) => {
				const L = st() && st().layers.find((l) => String(l.n) === String(e.options.layer))
				return setToggle(e.options.mode, !!(L && L.mute), `/rio/layer/${e.options.layer}/mute`, ctx)
			},
		},
		layer_solo: {
			name: 'Layer: solo (S)',
			options: [dd('layer', 'Layer', C.layers), onoff],
			callback: (e, ctx) => {
				const L = st() && st().layers.find((l) => String(l.n) === String(e.options.layer))
				return setToggle(e.options.mode, !!(L && L.solo), `/rio/layer/${e.options.layer}/solo`, ctx)
			},
		},
		layer_fade: {
			name: 'Layer: fade (F)',
			options: [dd('layer', 'Layer', C.layers)],
			callback: (e, ctx) => self.send(`/rio/layer/${e.options.layer}/fade`, undefined, ctx),
		},
		layer_opacity: {
			name: 'Layer: opacity',
			options: [dd('layer', 'Layer', C.layers), num('value', 'Opacity (%)', 100, 0, 100)],
			callback: (e, ctx) => self.send(`/rio/layer/${e.options.layer}/opacity`, pct(e.options.value), ctx),
		},
		layer_live_only: {
			name: 'Layer: live only (cues ignore it)',
			options: [dd('layer', 'Layer', C.layers), onoff],
			callback: (e, ctx) =>
				self.send(
					`/rio/layer/${e.options.layer}/exclude`,
					e.options.mode === 'toggle' ? undefined : e.options.mode === 'on' ? 1 : 0,
					ctx,
				),
		},
		layer_autoplay: {
			name: 'Layer: autoplay (Rio 0.7.9)',
			options: [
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
			callback: (e, ctx) => {
				self.needs('0.7.9', 'Layer: autoplay')
				return self.send(`/rio/layer/${e.options.layer}/autoplay/${e.options.play}`, undefined, ctx)
			},
		},
		layer_fx: {
			name: 'Layer: video effect on / off (Rio 0.7.9)',
			options: [dd('lfx', 'Video effect (layer › effect)', C.layerFx), onoff],
			callback: (e, ctx) => {
				self.needs('0.7.9', 'Layer: video effect on / off')
				const [l, k] = String(e.options.lfx || '').split(':')
				if (!l || !k) return
				return self.send(
					`/rio/layer/${l}/fx/${k}`,
					e.options.mode === 'toggle' ? undefined : e.options.mode === 'on' ? 1 : 0,
					ctx,
				)
			},
		},
		layer_speed: {
			name: 'Layer: speed of the clip playing',
			options: [dd('layer', 'Layer', C.layers), num('speed', 'Speed (×, 1 = normal)', 1, 0.125, 8, 0.05)],
			callback: (e, ctx) => self.send(`/rio/layer/${e.options.layer}/speed`, e.options.speed, ctx),
		},

		// ---- composition
		master: {
			name: 'Image: master level',
			options: [num('value', 'Level (%)', 100, 0, 100)],
			callback: (e, ctx) => self.send('/rio/master', pct(e.options.value), ctx),
		},
		speed: {
			name: 'Global playback speed',
			options: [num('speed', 'Speed (×, 1 = normal)', 1, 0.125, 8, 0.05)],
			callback: (e, ctx) => self.send('/rio/speed', e.options.speed, ctx),
		},
		outputs: {
			name: 'Video outputs: start / stop',
			options: [onoff],
			callback: (e, ctx) =>
				self.send(e.options.mode === 'toggle' ? '/rio/outputs' : `/rio/outputs/${e.options.mode}`, undefined, ctx),
		},
		output_one: {
			name: 'Video outputs: open / close one output (Rio 0.7.2)',
			options: [dd('output', 'Output', C.outputs), onoff],
			callback: (e, ctx) => {
				self.needs('0.7.2', 'Video outputs: one output')
				return self.send(
					`/rio/output/${e.options.output}`,
					e.options.mode === 'toggle' ? undefined : e.options.mode === 'on' ? 1 : 0,
					ctx,
				)
			},
		},

		// ---- audio tab
		audio_volume: {
			name: 'Audio: volume of a strip',
			description:
				'Up to 200 % (+6 dB) on buses, inputs and the PFL (Rio 0.7.2 above 100 %); the Master stops at 100 %.',
			options: [dd('strip', 'Strip', C.strips, 'master'), num('value', 'Volume (%)', 100, 0, 200)],
			callback: (e, ctx) => {
				const v = Math.max(0, Math.min(200, Number(e.options.value) || 0))
				if (v <= 100)
					return self.send(
						e.options.strip === 'master' ? '/rio/audio/master' : `${stripPath(e.options.strip)}/volume`,
						v / 100,
						ctx,
					)
				// above 0 dB: in dB (0…1 and 0…127 cannot go higher)
				self.needs('0.7.2', 'Audio: volume above 100 %')
				return self.send(`${stripPath(e.options.strip)}/db`, dbArg(20 * Math.log10(v / 100)), ctx)
			},
		},
		audio_volume_db: {
			name: 'Audio: volume of a strip in dB (Rio 0.7.2)',
			options: [dd('strip', 'Strip', C.strips, 'master'), num('db', 'Volume (dB, -60 = silence)', 0, -60, 6, 0.5)],
			callback: (e, ctx) => {
				self.needs('0.7.2', 'Audio: volume in dB')
				return self.send(`${stripPath(e.options.strip)}/db`, dbArg(e.options.db), ctx)
			},
		},
		audio_send: {
			name: 'Audio: send level to an aux (SEND ON AUX, Rio 0.7.2)',
			description: 'Aux = a bus or the PFL, in the order of Rio (the buses, then the PFL).',
			options: [
				dd(
					'strip',
					'From strip',
					C.strips.filter((s) => s.id !== 'pfl'),
					'bus:1',
				),
				dd('aux', 'To aux', C.auxes),
				num('db', 'Send level (dB, -60 = off)', 0, -60, 6, 0.5),
			],
			callback: (e, ctx) => {
				self.needs('0.7.2', 'Audio: send to an aux')
				return self.send(`${stripPath(e.options.strip)}/send/${e.options.aux}/db`, dbArg(e.options.db), ctx)
			},
		},
		audio_fx: {
			name: 'Audio: effect on / off (Rio 0.7.2)',
			options: [dd('fx', 'Audio effect', C.effects), onoff],
			callback: (e, ctx) => {
				self.needs('0.7.2', 'Audio: effect on / off')
				return self.send(
					`/rio/audio/fx/${e.options.fx}`,
					e.options.mode === 'toggle' ? undefined : e.options.mode === 'on' ? 1 : 0,
					ctx,
				)
			},
		},
		audio_mute: {
			name: 'Audio: mute a strip',
			options: [dd('strip', 'Strip', C.strips, 'master'), onoff],
			callback: (e, ctx) => {
				const s = stripState(st(), e.options.strip)
				const v = e.options.mode === 'toggle' ? undefined : e.options.mode === 'on' ? 1 : 0
				if (v !== undefined && s && !!s.mute === (v === 1)) return
				return self.send(`${stripPath(e.options.strip)}/mute`, v, ctx)
			},
		},
		audio_pfl: {
			name: 'Audio: PFL of a strip (listen before its fader)',
			options: [
				dd(
					'strip',
					'Strip',
					C.strips.filter((s) => s.id !== 'pfl'),
					'bus:1',
				),
				onoff,
			],
			callback: (e, ctx) =>
				self.send(
					`${stripPath(e.options.strip)}/pfl`,
					e.options.mode === 'toggle' ? undefined : e.options.mode === 'on' ? 1 : 0,
					ctx,
				),
		},
		// Rio 0.7: delay tap tempo (press the button in rhythm, the delay time follows)
		audio_delay_tap: {
			name: 'Audio: delay tap tempo (Rio 0.7)',
			options: [dd('delay', 'Delay', C.delays, 'all')],
			callback: (e, ctx) =>
				self.send(
					e.options.delay === 'all' ? '/rio/audio/delay/tap' : `/rio/audio/delay/${e.options.delay}/tap`,
					undefined,
					ctx,
				),
		},

		// ---- timeline
		tl_play: simple('Timeline: play', '/rio/timeline/play'),
		tl_pause: simple('Timeline: pause', '/rio/timeline/pause'),
		tl_stop: simple('Timeline: stop', '/rio/timeline/stop'),
		tl_continue: simple('Timeline: VALIDATE the hold', '/rio/timeline/continue'),
		tl_switch: simple('Timeline: switch to normal (the deck takes over)', '/rio/timeline/switch'),
		tl_select_play: {
			name: 'Timeline: select and play timeline n',
			options: [dd('tl', 'Timeline', C.timelines)],
			callback: (e, ctx) => self.send(`/rio/timeline/${e.options.tl}/play`, undefined, ctx),
		},
		tl_take: {
			name: 'Timeline: switch from the deck to timeline n (live, no cut)',
			options: [dd('tl', 'Timeline', C.timelines), num('from', 'From (seconds)', 0, 0, 86400)],
			callback: (e, ctx) => self.send(`/rio/timeline/${e.options.tl}/take`, e.options.from || undefined, ctx),
		},
		tl_seek: {
			name: 'Timeline: go to a second',
			options: [num('t', 'Time (seconds)', 0, 0, 86400, 0.1)],
			callback: (e, ctx) => self.send('/rio/timeline/seek', e.options.t, ctx),
		},
		encart: {
			name: 'Director view: inset message',
			options: [{ type: 'textinput', id: 'text', label: 'Message (empty = clear)', default: '', useVariables: true }],
			callback: (e, ctx) =>
				String(e.options.text || '').trim()
					? self.send('/rio/encart', String(e.options.text), ctx)
					: self.send('/rio/encart/clear', undefined, ctx),
		},

		// ---- sources
		clock: {
			name: 'Stopwatch: start / pause / reset',
			options: [
				dd('clock', 'Stopwatch source', C.clocks),
				{
					type: 'dropdown',
					id: 'cmd',
					label: 'Command',
					default: 'toggle',
					disableAutoExpression: true,
					choices: [
						{ id: 'toggle', label: 'Start / pause' },
						{ id: 'start', label: 'Start' },
						{ id: 'pause', label: 'Pause' },
						{ id: 'reset', label: 'Reset' },
						{ id: 'restart', label: 'Restart from zero' },
					],
				},
			],
			callback: (e, ctx) => self.send(`/rio/clock/${e.options.clock}/${e.options.cmd}`, undefined, ctx),
		},
		text_step: {
			name: 'Text source: next / previous text',
			options: [
				dd('text', 'Text source', C.texts),
				{
					type: 'dropdown',
					id: 'dir',
					label: 'Direction',
					default: 'next',
					disableAutoExpression: true,
					choices: [
						{ id: 'next', label: 'Next' },
						{ id: 'prev', label: 'Previous' },
					],
				},
			],
			callback: (e, ctx) => self.send(`/rio/text/${e.options.text}/${e.options.dir}`, undefined, ctx),
		},
		text_item: {
			name: 'Text source: show text k',
			options: [dd('text', 'Text source', C.texts), num('item', 'Text number', 1, 1, 999)],
			callback: (e, ctx) => self.send(`/rio/text/${e.options.text}/item/${e.options.item}`, undefined, ctx),
		},
		pdf: {
			name: 'PDF: page (the PDF on screen, or the PDF of a cell)',
			description:
				'Layer and column of the PDF in the deck (on air, or waiting in the Preview), for a show with several PDF; 0 = the PDF on screen (top layer).',
			options: [
				// Rio 0.7.5: which PDF — 0 / 0 = the PDF on screen, as before
				dd(
					'layer',
					'Layer of the PDF (0 = the PDF on screen)',
					[{ id: '0', label: '0. The PDF on screen' }, ...C.layers],
					'0',
				),
				dd('column', 'Column of the PDF', [{ id: '0', label: '0. —' }, ...C.columns], '0'),
				{
					type: 'dropdown',
					id: 'cmd',
					label: 'Page',
					default: 'next',
					// read by the visibility rule of "Page number": cannot be an expression (review M1)
					disableAutoExpression: true,
					choices: [
						{ id: 'next', label: 'Next' },
						{ id: 'prev', label: 'Previous' },
						{ id: 'first', label: 'First' },
						{ id: 'last', label: 'Last' },
						{ id: 'page', label: 'Page number…' },
					],
				},
				{ ...num('page', 'Page number', 1, 1, 9999), isVisibleExpression: '$(options:cmd) == "page"' },
			],
			callback: (e, ctx) => {
				const o = e.options
				const l = parseInt(o.layer, 10) || 0
				const c = parseInt(o.column, 10) || 0
				const end = o.cmd === 'page' ? `page/${o.page}` : o.cmd
				if (l > 0 && c > 0) {
					if (self.state && !self.state.monitors) self.needs('0.7.5', 'PDF of a deck cell')
					return self.send(`/rio/pdf/${l}/${c}/${end}`, undefined, ctx)
				}
				return self.send(`/rio/pdf/${end}`, undefined, ctx)
			},
		},

		// ---- tempo
		bpm_set: {
			name: 'Tempo: set BPM',
			options: [num('bpm', 'BPM', 120, 20, 300, 0.1)],
			callback: (e, ctx) => self.send('/rio/bpm', e.options.bpm, ctx),
		},
		bpm_tap: simple('Tempo: tap', '/rio/bpm/tap'),
		bpm_half: simple('Tempo: ÷2', '/rio/bpm/half'),
		bpm_double: simple('Tempo: ×2', '/rio/bpm/double'),
		bpm_resync: simple('Tempo: beat 1 now', '/rio/bpm/resync'),

		// ---- Plate (Rio 0.7.6): one plate; its own speed and BPM, separate from the deck's
		plate_send: {
			name: 'Plate: send live (cut)',
			options: [],
			callback: (e, ctx) => {
				self.needs('0.7.6', 'Plate')
				return self.send('/rio/plate/send', undefined, ctx)
			},
		},
		plate_send_fade: {
			name: 'Plate: send live with a fade',
			options: [
				{ type: 'checkbox', id: 'rio', label: 'Fade duration set in Rio', default: true },
				{ ...num('fade', 'Fade duration (s)', 1, 0, 60, 0.1), isVisibleExpression: '!$(options:rio)' },
			],
			callback: (e, ctx) => {
				self.needs('0.7.6', 'Plate')
				return self.send('/rio/plate/send/fade', e.options.rio ? undefined : e.options.fade, ctx)
			},
		},
		plate_panic: {
			name: 'Plate: PANIC (everything on air from the plate fades out; twice: cut)',
			options: [],
			callback: (e, ctx) => {
				self.needs('0.7.7', 'Plate PANIC')
				return self.send('/rio/plate/panic', undefined, ctx)
			},
		},
		// Rio 0.7.7: looks of the Plate — load one in the preparation, or send it live (fade / cut)
		plate_look: {
			name: 'Plate: look (load in the preparation, or send live)',
			options: [dd('look', 'Look', C.plateLooks), lookModeNum],
			callback: (e, ctx) => {
				self.needs('0.7.7', 'Plate looks')
				const m = e.options.mode
				if (m === 'preview') self.needs('0.7.9', 'Plate look in the Preview')
				return self.send(
					`/rio/plate/look/${encodeURIComponent(String(e.options.look).trim())}${m === 'load' ? '' : '/' + m}`,
					undefined,
					ctx,
				)
			},
		},
		plate_look_num: {
			name: 'Plate: look by number (play, preview or load)',
			description:
				'The number of the look in Rio (left of its name in the Looks list): it stays the same when the looks are reordered.',
			options: [num('num', 'Look number', 1, 1, 9999), lookModeNum],
			callback: (e, ctx) => {
				self.needs('0.7.9', 'Plate looks by number')
				const n = Math.round(Number(e.options.num))
				if (!(n > 0)) return
				const m = e.options.mode
				return self.send(`/rio/plate/look/${n}${m === 'load' ? '' : '/' + m}`, undefined, ctx)
			},
		},
		plate_look_step: {
			name: 'Plate: next / previous look',
			options: [
				{
					type: 'dropdown',
					id: 'dir',
					label: 'Look',
					default: 'next',
					disableAutoExpression: true,
					choices: [
						{ id: 'next', label: 'Next' },
						{ id: 'prev', label: 'Previous' },
					],
				},
				lookMode,
			],
			callback: (e, ctx) => {
				self.needs('0.7.7', 'Plate looks')
				const m = e.options.mode
				return self.send(
					`/rio/plate/look/${e.options.dir === 'prev' ? 'prev' : 'next'}${m === 'load' ? '' : '/' + m}`,
					undefined,
					ctx,
				)
			},
		},
		plate_fade: {
			name: 'Plate: duration of the send fade',
			options: [
				{
					type: 'dropdown',
					id: 'mode',
					label: 'Mode',
					default: 'set',
					disableAutoExpression: true,
					choices: [
						{ id: 'set', label: 'Set to' },
						{ id: 'add', label: 'Add (negative: remove)' },
					],
				},
				num('value', 'Seconds', 1, -60, 60, 0.1),
			],
			callback: (e, ctx) => {
				self.needs('0.7.6', 'Plate')
				const cur = (st() && st().plate && st().plate.fade) || 0
				const v = e.options.mode === 'add' ? cur + Number(e.options.value || 0) : Number(e.options.value || 0)
				return self.send('/rio/plate/fade', Math.round(Math.max(0, Math.min(60, v)) * 100) / 100, ctx)
			},
		},
		plate_direct: {
			name: 'Plate: Direct (every change goes live at once)',
			options: [onoff],
			callback: (e, ctx) => {
				self.needs('0.7.6', 'Plate')
				return self.send(
					'/rio/plate/direct',
					e.options.mode === 'toggle' ? undefined : e.options.mode === 'on' ? 1 : 0,
					ctx,
				)
			},
		},
		plate_item_vis: {
			name: 'Plate: eye of an element (staged, goes live with the next send)',
			options: [dd('item', 'Element', C.plateItems), { ...onoff, label: 'Show (on) / hide (off)' }],
			callback: (e, ctx) => {
				self.needs('0.7.6', 'Plate')
				return self.send(
					`/rio/plate/item/${encodeURIComponent(e.options.item)}/vis`,
					e.options.mode === 'toggle' ? undefined : e.options.mode === 'on' ? 1 : 0,
					ctx,
				)
			},
		},
		plate_item_fade: {
			name: 'Plate: F of an element (fade on air at once)',
			options: [dd('item', 'Element', C.plateItems), { ...onoff, label: 'Fade in (on) / out (off)' }],
			callback: (e, ctx) => {
				self.needs('0.7.6', 'Plate')
				return self.send(
					`/rio/plate/item/${encodeURIComponent(e.options.item)}/fade`,
					e.options.mode === 'toggle' ? undefined : e.options.mode === 'on' ? 1 : 0,
					ctx,
				)
			},
		},
		// Rio 0.7.8: groups of the Plate (by name, or place among the groups from the top)
		plate_group_step: {
			name: 'Plate: next / previous element of a group',
			description:
				'Shows the next (or previous) element of the group and hides the others. Staged (goes live with the next send), or on air at once with the fade of the Plate (Rio 0.7.8).',
			options: [
				dd('group', 'Group', C.plateGroups),
				{
					type: 'dropdown',
					id: 'dir',
					label: 'Element',
					default: 'next',
					disableAutoExpression: true,
					choices: [
						{ id: 'next', label: 'Next' },
						{ id: 'prev', label: 'Previous' },
					],
				},
				{
					type: 'dropdown',
					id: 'mode',
					label: 'On press',
					default: 'stage',
					disableAutoExpression: true,
					choices: [
						{ id: 'stage', label: 'Staged (goes live with the next send)' },
						{ id: 'fade', label: 'On air at once, with the fade of the Plate' },
					],
				},
			],
			callback: (e, ctx) => {
				self.needs('0.7.8', 'Plate groups')
				const g = encodeURIComponent(String(e.options.group ?? '').trim())
				return self.send(
					`/rio/plate/group/${g}/${e.options.dir === 'prev' ? 'prev' : 'next'}${e.options.mode === 'fade' ? '/fade' : ''}`,
					undefined,
					ctx,
				)
			},
		},
		plate_group_vis: {
			name: 'Plate: show / hide a whole group',
			description:
				'Eye of the group (staged, goes live with the next send) or F (fade on air at once). In a "one at a time" group, its element (Rio 0.7.8).',
			options: [
				dd('group', 'Group', C.plateGroups),
				{
					type: 'dropdown',
					id: 'how',
					label: 'How',
					default: 'vis',
					disableAutoExpression: true,
					choices: [
						{ id: 'vis', label: 'Eye (staged, goes live with the next send)' },
						{ id: 'fade', label: 'F (fade on air at once)' },
					],
				},
				{ ...onoff, label: 'Show (on) / hide (off)' },
			],
			callback: (e, ctx) => {
				self.needs('0.7.8', 'Plate groups')
				const g = encodeURIComponent(String(e.options.group ?? '').trim())
				return self.send(
					`/rio/plate/group/${g}/${e.options.how === 'fade' ? 'fade' : 'vis'}`,
					e.options.mode === 'toggle' ? undefined : e.options.mode === 'on' ? 1 : 0,
					ctx,
				)
			},
		},
		plate_speed: {
			name: 'Plate: speed (its own, not the deck’s)',
			options: [
				{
					type: 'dropdown',
					id: 'mode',
					label: 'Mode',
					default: 'set',
					disableAutoExpression: true,
					choices: [
						{ id: 'set', label: 'Set to' },
						{ id: 'mul', label: 'Multiply by (e.g. 2 faster, 0.5 slower)' },
					],
				},
				num('speed', 'Speed (×, 1 = normal)', 1, 0.125, 8, 0.05),
			],
			callback: (e, ctx) => {
				self.needs('0.7.6', 'Plate')
				const cur = (st() && st().plate && st().plate.speed) || 1
				const v = e.options.mode === 'mul' ? cur * Number(e.options.speed || 1) : Number(e.options.speed || 1)
				return self.send('/rio/plate/speed', Math.round(Math.max(0.125, Math.min(8, v)) * 1000) / 1000, ctx)
			},
		},
		plate_bpm_set: {
			name: 'Plate: set BPM',
			options: [num('bpm', 'BPM', 120, 20, 300, 0.1)],
			callback: (e, ctx) => {
				self.needs('0.7.6', 'Plate')
				return self.send('/rio/plate/bpm', e.options.bpm, ctx)
			},
		},
		plate_bpm_tap: simple('Plate: tempo tap', '/rio/plate/bpm/tap'),
		plate_bpm_half: simple('Plate: BPM ÷2', '/rio/plate/bpm/half'),
		plate_bpm_double: simple('Plate: BPM ×2', '/rio/plate/bpm/double'),
		plate_bpm_resync: simple('Plate: beat 1 now', '/rio/plate/bpm/resync'),
		plate_bpm_deck: simple('Plate: take the BPM of the deck (once)', '/rio/plate/bpm/deck'),

		// ---- anything else
		custom: {
			name: 'Custom command (Rio address)',
			description: 'Any address of Rio’s OSC / HTTP API (Rio › Options › Companion), e.g. /rio/layer/2/clear',
			options: [
				{ type: 'textinput', id: 'path', label: 'Address', default: '/rio/go', useVariables: true },
				{ type: 'textinput', id: 'value', label: 'Value (optional)', default: '', useVariables: true },
			],
			callback: (e, ctx) => {
				let p = String(e.options.path || '').trim()
				if (!p.startsWith('/')) p = '/' + p
				if (!p.startsWith('/rio')) p = '/rio' + p
				return self.send(p, e.options.value === '' ? undefined : e.options.value, ctx)
			},
		},
	})
}

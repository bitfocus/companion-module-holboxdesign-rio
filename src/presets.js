// Ready-made buttons: show control, Preview, timeline, deck (ONE Media button and
// ONE Column button: the layer / column are local variables of the button), layers,
// audio desk, stopwatches. Built from the state of Rio, so they follow the show;
// layer names are variables, so a button already placed follows a rename in Rio.

const { plateGroupNames, AUTOPLAY } = require('./choices')
const ORANGE = 0xf97948
const GREEN = 0x1f8a3e
const RED = 0xc0392b
const YELLOW = 0xc99a06
const BLUE = 0x1e5fb3
const VIOLET = 0x7b3fc4
const DARK = 0x1b1f26
const BLACK = 0x000000
const WHITE = 0xffffff
const DIM = 0x9aa0a6 // media name on a cell that is not playing
const EMPTY = 0x5f6368 // empty cell

const btn = (name, text, actions, feedbacks = [], style = {}) => ({
	type: 'simple',
	name,
	style: { text, size: 'auto', color: WHITE, bgcolor: DARK, ...style },
	steps: [{ down: actions, up: [] }],
	feedbacks,
})
const act = (actionId, options = {}) => ({ actionId, options })
const fb = (feedbackId, options, style) => ({ feedbackId, options, style })

module.exports = function (self) {
	const st = self.state
	// variables of this connection: $(<connection name>:...)
	const v = (name) => `$(${self.label}:${name})`
	const presets = {}
	const sections = []
	const add = (list, id, def) => {
		presets[id] = def
		list.push(id)
	}

	// ---- show control
	const show = []
	add(show, 'go', btn('GO', 'GO\n' + v('cue_playhead_number'), [act('go')], [], { bgcolor: GREEN, size: '18' }))
	add(show, 'goback', btn('GO back', '◀\nBACK', [act('goback')]))
	add(show, 'gonext', btn('GO next', 'NEXT\n▶', [act('gonext')]))
	add(show, 'panic', btn('Panic', 'PANIC!', [act('panic')], [], { bgcolor: RED }))
	add(show, 'ftb', btn('FTB', 'FTB', [act('ftb')], [fb('ftb', {}, { bgcolor: RED })]))
	add(show, 'blackout', btn('Blackout', 'BLACK\nOUT', [act('blackout')], [fb('blackout', {}, { bgcolor: RED })]))
	add(
		show,
		'next_cue',
		btn('Next cue name', 'NEXT\n' + v('cue_playhead_name'), [], [], { size: '14', bgcolor: BLACK, color: ORANGE }),
	)
	add(
		show,
		'outputs',
		btn('Outputs', 'OUTPUTS', [act('outputs', { mode: 'toggle' })], [fb('outputs_on', {}, { bgcolor: BLUE })]),
	)
	add(
		show,
		'cues_pause',
		btn(
			'Cues: pause / resume',
			'⏸\nCUES',
			[act('cues_pause', { mode: 'toggle' })],
			[fb('paused', { what: 'cues' }, { bgcolor: ORANGE, color: BLACK })],
		),
	)
	add(show, 'cues_restart', btn('Cues: from the start', '⏮\nCUES', [act('cues_restart')]))
	add(
		show,
		'clips_pause',
		btn(
			'Deck: pause / resume',
			'⏸\nDECK',
			[act('clips_pause', { mode: 'toggle' })],
			[fb('paused', { what: 'clips' }, { bgcolor: ORANGE, color: BLACK })],
		),
	)
	add(show, 'clips_restart', btn('Deck: from the start', '⏮\nDECK', [act('clips_restart')]))
	sections.push({ id: 'show', name: 'Show control', definitions: show })

	// ---- Preview (Rio 0.7: several layers at once; SWAP = the Preview on air, what played back in the Preview)
	const pv = []
	const pvOn = [fb('preview_any', {}, { bgcolor: ORANGE, color: BLACK })]
	add(pv, 'pv_cut', btn('Preview CUT', 'CUT', [act('preview_cut')], pvOn, { size: '18' }))
	add(pv, 'pv_fade', btn('Preview FADE', 'FADE', [act('preview_fade')], pvOn, { size: '18' }))
	add(pv, 'pv_swap', btn('Preview SWAP', '⇄\nSWAP', [act('preview_swap', { fade: false })], pvOn))
	add(pv, 'pv_swap_fade', btn('Preview SWAP with fade', '⇄ SWAP\nFADE', [act('preview_swap', { fade: true })], pvOn))
	add(pv, 'pv_clear', btn('Preview: clear', '✕\nPREVIEW', [act('preview_clear')], pvOn))
	add(
		pv,
		'pv_show',
		btn('Preview: what waits in it', 'PREVIEW\n' + v('preview'), [], [], { size: '7', bgcolor: BLACK, color: ORANGE }),
	)
	sections.push({ id: 'preview', name: 'Preview', definitions: pv })

	// ---- timeline
	const tl = []
	add(tl, 'tl_play', btn('Timeline play', 'TL\n▶', [act('tl_play')], [fb('timeline_playing', {}, { bgcolor: GREEN })]))
	add(tl, 'tl_pause', btn('Timeline pause', 'TL\n❚❚', [act('tl_pause')]))
	add(tl, 'tl_stop', btn('Timeline stop', 'TL\n■', [act('tl_stop')]))
	add(
		tl,
		'tl_validate',
		btn(
			'Validate the hold',
			'VALIDATE\n' + v('timeline_hold'),
			[act('tl_continue')],
			[fb('timeline_hold', {}, { bgcolor: ORANGE, color: BLACK })],
			{ size: '14' },
		),
	)
	add(
		tl,
		'tl_time',
		btn('Timeline remaining', v('timeline_name') + '\n-' + v('timeline_remaining'), [], [], {
			size: '14',
			bgcolor: BLACK,
		}),
	)
	add(tl, 'tl_switch', btn('Back to the deck', 'TO\nDECK', [act('tl_switch')]))
	sections.push({ id: 'timeline', name: 'Timeline', definitions: tl })

	// ---- deck: ONE Media button (and ONE Column button) instead of one preset per clip.
	// The layer, the column and what a press does are local variables of the button
	// ($(local:layer), $(local:column), $(local:press)), read by the action AND the feedback.
	const deck = []
	const local = (name) => ({ isExpression: true, value: `$(local:${name})` })
	const localVar = (name, headline) => ({ variableType: 'simple', variableName: name, startupValue: 1, headline })
	const cell = { layer: local('layer'), column: local('column') }
	add(deck, 'media', {
		type: 'simple',
		name: 'Media (layer × column): blue in the Preview, green on air',
		keywords: ['media', 'clip', 'cell', 'deck', 'layer', 'column', 'preview', 'program'],
		// 1.2.0: boolean looks (on air wins over the Preview: last in the list) and the media name as a
		// local variable computed by a value feedback ($(local:label))
		style: { text: '$(local:label)', size: '14', color: DIM, bgcolor: BLACK },
		previewStyle: { text: 'Media', size: '14', color: WHITE, bgcolor: GREEN },
		steps: [
			{ down: [act('media', { layer: local('layer'), column: local('column'), press: local('press') })], up: [] },
		],
		feedbacks: [
			fb('media_empty', cell, { color: EMPTY }),
			fb('media_in_preview', cell, { bgcolor: BLUE, color: WHITE }),
			fb('media_on_air', cell, { bgcolor: GREEN, color: WHITE }),
		],
		localVariables: [
			localVar('layer', 'Layer number in Rio'),
			localVar('column', 'Column number of the deck shown in Rio'),
			{
				variableType: 'simple',
				variableName: 'press',
				startupValue: 'play',
				headline: 'On press: play (now), preview (add to / remove from the Preview) or next (next loop start)',
			},
			{
				variableType: 'feedback',
				variableName: 'label',
				feedbackId: 'media_name',
				options: { ...cell, press: local('press') },
				headline: 'Name of the media, written by Rio',
			},
		],
	})
	add(deck, 'column', {
		type: 'simple',
		name: 'Column: play a whole column',
		keywords: ['column', 'deck'],
		style: { text: '▶ COL\n$(local:column)', size: '14', color: BLACK, bgcolor: ORANGE },
		steps: [{ down: [act('column', { column: local('column') })], up: [] }],
		feedbacks: [],
		localVariables: [localVar('column', 'Column number of the deck shown in Rio')],
	})
	// Placed as TEMPLATE groups (one button each): Companion 5.1 places presets “linked”, and a linked
	// button only lets the user change the variables a template gave it — a simple preset gives none,
	// so the layer / column could not be set at all. With a template group, the linked button shows
	// editable `layer` / `column` fields (and a copied button gets them as its local variables).
	const single = (id, name, variable, common) => ({
		id,
		type: 'template',
		name,
		presetId: id,
		templateVariableName: variable,
		templateValues: [{ value: 1 }],
		...(common ? { commonVariableValues: common } : {}),
	})
	sections.push({
		id: 'deck',
		name: 'Deck',
		definitions: [
			{
				id: 'media',
				type: 'template',
				name: 'Media (layer × column)',
				presetId: 'media',
				templateVariableName: 'press',
				templateValues: [
					{ name: 'Media: play now', value: 'play' },
					{ name: 'Media: add to / remove from the Preview', value: 'preview' },
					{ name: 'Media: play at the next loop start', value: 'next' },
				],
				commonVariableValues: { layer: 1, column: 1 },
			},
			single('column', 'Column', 'column'),
		],
	})

	// ---- deck scroll (Rio 0.7.9): four buttons, and two knobs for a Stream Deck + (rotation = one step)
	const scroll = []
	const sc = (dir) => act('deck_scroll', { dir, steps: 1 })
	add(scroll, 'deck_scroll_left', btn('Deck: one column to the left', '◀\nCOLUMN', [sc('left')]))
	add(scroll, 'deck_scroll_right', btn('Deck: one column to the right', 'COLUMN\n▶', [sc('right')]))
	add(scroll, 'deck_scroll_up', btn('Deck: one layer up', '▲\nLAYER', [sc('up')]))
	add(scroll, 'deck_scroll_down', btn('Deck: one layer down', 'LAYER\n▼', [sc('down')]))
	add(scroll, 'deck_scroll_knob_columns', {
		type: 'simple',
		name: 'Deck: knob — turn to scroll the columns (Stream Deck +)',
		keywords: ['deck', 'scroll', 'encoder', 'knob', 'rotary', 'column'],
		style: { text: '⇔\nCOLUMNS', size: '14', color: WHITE, bgcolor: DARK },
		steps: [{ down: [], up: [], rotate_left: [sc('left')], rotate_right: [sc('right')] }],
		feedbacks: [],
	})
	add(scroll, 'deck_scroll_knob_layers', {
		type: 'simple',
		name: 'Deck: knob — turn to scroll the layers (Stream Deck +)',
		keywords: ['deck', 'scroll', 'encoder', 'knob', 'rotary', 'layer'],
		style: { text: '⇕\nLAYERS', size: '14', color: WHITE, bgcolor: DARK },
		steps: [{ down: [], up: [], rotate_left: [sc('up')], rotate_right: [sc('down')] }],
		feedbacks: [],
	})
	sections.push({ id: 'deck_scroll', name: 'Deck scroll', definitions: scroll })

	// ---- monitors (Rio 0.7.5): ONE Monitor button — monitor, layer and column are local variables;
	// the monitor shows the cell (camera live, or the media in a loop), never the Preview or on air
	const mon = []
	add(mon, 'monitor', {
		type: 'simple',
		name: 'Monitor (monitor × layer × column): violet while the monitor watches the cell',
		keywords: ['monitor', 'camera', 'input', 'watch', 'cell', 'deck', 'layer', 'column'],
		style: { text: 'M$(local:monitor)\n$(local:label)', size: '14', color: DIM, bgcolor: BLACK },
		previewStyle: { text: 'Monitor', bgcolor: VIOLET },
		steps: [
			{
				down: [act('monitor', { monitor: local('monitor'), layer: local('layer'), column: local('column') })],
				up: [],
			},
		],
		feedbacks: [
			fb('media_empty', cell, { color: EMPTY }),
			fb('monitor_watches', { monitor: local('monitor'), ...cell }, { bgcolor: VIOLET, color: WHITE }),
		],
		localVariables: [
			localVar('monitor', 'Monitor number in Rio (1 = the first one created)'),
			localVar('layer', 'Layer number in Rio'),
			localVar('column', 'Column number of the deck shown in Rio'),
			{
				variableType: 'feedback',
				variableName: 'label',
				feedbackId: 'media_name',
				options: { ...cell, press: 'play' },
				headline: 'Name of the media of the cell, written by Rio',
			},
		],
	})
	sections.push({
		id: 'monitors',
		name: 'Monitors',
		definitions: [single('monitor', 'Monitor (monitor × layer × column)', 'monitor', { layer: 1, column: 1 })],
	})

	// ---- layers
	if (st && st.layers.length) {
		const lay = []
		for (const L of st.layers) {
			const o = { layer: String(L.n) }
			add(
				lay,
				`layer_mute_${L.n}`,
				btn(
					`Mute ${L.name}`,
					'M\n' + v(`layer_${L.n}_name`),
					[act('layer_mute', { ...o, mode: 'toggle' })],
					[fb('layer_mute', o, { bgcolor: RED })],
					{ size: '14' },
				),
			)
			add(
				lay,
				`layer_clear_${L.n}`,
				btn(
					`Clear ${L.name}`,
					'✕\n' + v(`layer_${L.n}_name`),
					[act('layer_clear', o)],
					[fb('layer_playing', o, { bgcolor: GREEN })],
					{
						size: '14',
					},
				),
			)
			add(
				lay,
				`layer_solo_${L.n}`,
				btn(
					`Solo ${L.name}`,
					'S\n' + v(`layer_${L.n}_name`),
					[act('layer_solo', { ...o, mode: 'toggle' })],
					[fb('layer_solo', o, { bgcolor: YELLOW, color: BLACK })],
					{ size: '14' },
				),
			)
			add(
				lay,
				`layer_fade_${L.n}`,
				btn(`Fade ${L.name}`, 'F\n' + v(`layer_${L.n}_name`), [act('layer_fade', o)], [], { size: '14' }),
			)
			add(
				lay,
				`layer_live_${L.n}`,
				btn(
					`Live only ${L.name}`,
					'⊘ LIVE\n' + v(`layer_${L.n}_name`),
					[act('layer_live_only', { ...o, mode: 'toggle' })],
					[fb('layer_live_only', o, { bgcolor: YELLOW, color: BLACK })],
					{ size: '14' },
				),
			)
		}
		sections.push({ id: 'layers', name: 'Layers', definitions: lay })

		// Rio 0.7.9: autoplay of each layer, and its video effects on / off
		const AP_TEXT = { clip: 'CLIP', loop: 'LOOP', once: 'ONCE', prev: '← AUTO', next: 'AUTO →', random: 'AUTO ?' }
		const lfx = []
		for (const L of st.layers) {
			const o = { layer: String(L.n) }
			for (const m of AUTOPLAY)
				add(
					lfx,
					`layer_autoplay_${L.n}_${m.id}`,
					btn(
						`Autoplay ${L.name}: ${m.label}`,
						`${AP_TEXT[m.id]}\n` + v(`layer_${L.n}_name`),
						[act('layer_autoplay', { ...o, play: m.id })],
						[fb('layer_autoplay', { ...o, play: m.id }, { bgcolor: BLUE })],
						{ size: '14' },
					),
				)
			for (const x of L.fx || []) {
				const fo = { lfx: `${L.n}:${x.n}` }
				add(
					lfx,
					`layer_fx_${L.n}_${x.n}`,
					btn(
						`Effect ${x.name} of ${L.name}: on / off`,
						`FX ${x.name}\n` + v(`layer_${L.n}_name`),
						[act('layer_fx', { ...fo, mode: 'toggle' })],
						[fb('layer_fx_on', fo, { bgcolor: GREEN })],
						{ size: '7' },
					),
				)
			}
		}
		sections.push({ id: 'layer_fx', name: 'Layers: autoplay and video effects', definitions: lfx })
	}

	// ---- audio desk
	const audio = []
	const strips = [{ id: 'master', name: 'Master' }]
	if (st) {
		st.audio.buses.forEach((b) => strips.push({ id: `bus:${b.n}`, name: b.name }))
		st.audio.inputs.forEach((i) => strips.push({ id: `input:${i.n}`, name: i.name }))
	}
	for (const s of strips) {
		const k = s.id.replace(':', '_')
		add(
			audio,
			`mute_${k}`,
			btn(
				`Mute ${s.name}`,
				`MUTE\n${s.name}`,
				[act('audio_mute', { strip: s.id, mode: 'toggle' })],
				[fb('audio_mute', { strip: s.id }, { bgcolor: RED })],
				{ size: '14' },
			),
		)
		add(
			audio,
			`pfl_${k}`,
			btn(
				`PFL ${s.name}`,
				`PFL\n${s.name}`,
				[act('audio_pfl', { strip: s.id, mode: 'toggle' })],
				[fb('audio_pfl', { strip: s.id }, { bgcolor: YELLOW, color: BLACK })],
				{ size: '14' },
			),
		)
	}
	// delays: TAP in rhythm (Rio 0.7); every audio effect: on / off (Rio 0.7.2)
	if (st && st.audio.delays && st.audio.delays.length) {
		add(audio, 'delay_tap_all', btn('TAP every delay', 'TAP\nDELAYS', [act('audio_delay_tap', { delay: 'all' })]))
		for (const d of st.audio.delays)
			add(
				audio,
				`delay_tap_${d.n}`,
				btn(`TAP ${d.name}`, `TAP\n${d.name}`, [act('audio_delay_tap', { delay: String(d.n) })], [], { size: '7' }),
			)
	}
	if (st && st.audio.effects)
		for (const x of st.audio.effects) {
			const o = { fx: String(x.n) }
			add(
				audio,
				`fx_${x.n}`,
				btn(
					`Effect ${x.name}: on / off`,
					`FX\n${x.name}`,
					[act('audio_fx', { ...o, mode: 'toggle' })],
					[fb('audio_fx_on', o, { bgcolor: GREEN })],
					{
						size: '7',
					},
				),
			)
		}
	sections.push({ id: 'audio', name: 'Audio desk', definitions: audio })

	// ---- tempo
	const tempo = []
	add(tempo, 'bpm_show', btn('Tempo', v('bpm') + '\nBPM', [], [], { size: '14', bgcolor: BLACK }))
	add(
		tempo,
		'bpm_tap',
		btn('Tempo: tap', 'TAP', [act('bpm_tap')], [fb('bpm_beat', { what: 'deck' }, { bgcolor: ORANGE, color: BLACK })], {
			size: '18',
		}),
	)
	add(
		tempo,
		'speed_show',
		btn(
			'Global speed (×1 on press)',
			'×' + v('speed') + '\nSPEED',
			[act('speed', { speed: 1 })],
			[fb('speed_changed', { what: 'deck' }, { bgcolor: ORANGE, color: BLACK })],
			{ size: '14' },
		),
	)
	add(tempo, 'bpm_half', btn('Tempo: ÷2', 'BPM\n÷2', [act('bpm_half')]))
	add(tempo, 'bpm_double', btn('Tempo: ×2', 'BPM\n×2', [act('bpm_double')]))
	add(tempo, 'bpm_resync', btn('Tempo: beat 1 now', '⟲\nBEAT 1', [act('bpm_resync')]))
	sections.push({ id: 'tempo', name: 'Tempo', definitions: tempo })

	// ---- Plate (Rio 0.7.6): sending, its own speed and BPM, then the eye / F of each element
	const plate = []
	add(
		plate,
		'plate_send',
		btn(
			'Plate: send live',
			'SEND\nLIVE',
			[act('plate_send')],
			[fb('plate_pending', { blink: true }, { bgcolor: ORANGE, color: BLACK })],
			{ size: '14' },
		),
	)
	add(
		plate,
		'plate_send_fade',
		btn(
			'Plate: send live with a fade',
			'SEND FADE\n' + v('plate_fade') + ' s',
			[act('plate_send_fade', { rio: true, fade: 1 })],
			[fb('plate_pending', { blink: true }, { bgcolor: ORANGE, color: BLACK })],
			{ size: '14' },
		),
	)
	add(plate, 'plate_panic', btn('Plate: PANIC', 'PLATE\nPANIC', [act('plate_panic')], [], { bgcolor: RED, size: '14' }))
	add(
		plate,
		'plate_look_next_go',
		btn(
			'Plate: next look, live with the fade',
			'NEXT\nLOOK ▶',
			[act('plate_look_step', { dir: 'next', mode: 'go' })],
			[],
			{
				size: '14',
			},
		),
	)
	add(
		plate,
		'plate_look_prev_go',
		btn(
			'Plate: previous look, live with the fade',
			'◀ PREV\nLOOK',
			[act('plate_look_step', { dir: 'prev', mode: 'go' })],
			[],
			{
				size: '14',
			},
		),
	)
	// 1.4.0 (Rio 0.7.9): a look by its number — set the number on the button
	add(
		plate,
		'plate_look_num_go',
		btn(
			'Plate: play look number 1 (set the number on the button)',
			'PLAY\nLOOK 1',
			[act('plate_look_num', { num: 1, mode: 'go' })],
			[],
			{ size: '14' },
		),
	)
	add(
		plate,
		'plate_look_num_preview',
		btn(
			'Plate: preview look number 1 (set the number on the button)',
			'PREVIEW\nLOOK 1',
			[act('plate_look_num', { num: 1, mode: 'preview' })],
			[],
			{ size: '14', bgcolor: 0x3a1d5c },
		),
	)
	add(
		plate,
		'plate_look_show',
		btn('Plate: look on air', 'LIVE\n' + v('plate_look_live'), [], [], { size: '7', bgcolor: BLACK }),
	)
	add(
		plate,
		'plate_fade_down',
		btn('Plate: fade −0.5 s', 'FADE\n−0.5 s', [act('plate_fade', { mode: 'add', value: -0.5 })], [], { size: '14' }),
	)
	add(
		plate,
		'plate_fade_up',
		btn('Plate: fade +0.5 s', 'FADE\n+0.5 s', [act('plate_fade', { mode: 'add', value: 0.5 })], [], { size: '14' }),
	)
	add(
		plate,
		'plate_direct',
		btn(
			'Plate: Direct',
			'DIRECT',
			[act('plate_direct', { mode: 'toggle' })],
			[fb('plate_direct', {}, { bgcolor: RED })],
			{ size: '14' },
		),
	)
	add(
		plate,
		'plate_speed_show',
		btn(
			'Plate: speed (×1 on press)',
			'×' + v('plate_speed') + '\nPLATE',
			[act('plate_speed', { mode: 'set', speed: 1 })],
			[fb('speed_changed', { what: 'plate' }, { bgcolor: ORANGE, color: BLACK })],
			{ size: '14' },
		),
	)
	add(
		plate,
		'plate_speed_down',
		btn('Plate: speed ÷2', 'SPEED\n÷2', [act('plate_speed', { mode: 'mul', speed: 0.5 })], [], { size: '14' }),
	)
	add(
		plate,
		'plate_speed_up',
		btn('Plate: speed ×2', 'SPEED\n×2', [act('plate_speed', { mode: 'mul', speed: 2 })], [], { size: '14' }),
	)
	add(
		plate,
		'plate_bpm_show',
		btn('Plate: tempo', v('plate_bpm') + '\nPLATE BPM', [], [], { size: '14', bgcolor: BLACK }),
	)
	add(
		plate,
		'plate_bpm_tap',
		btn(
			'Plate: tap',
			'TAP\nPLATE',
			[act('plate_bpm_tap')],
			[fb('bpm_beat', { what: 'plate' }, { bgcolor: ORANGE, color: BLACK })],
			{ size: '14' },
		),
	)
	add(plate, 'plate_bpm_half', btn('Plate: BPM ÷2', 'PLATE\nBPM ÷2', [act('plate_bpm_half')], [], { size: '14' }))
	add(plate, 'plate_bpm_double', btn('Plate: BPM ×2', 'PLATE\nBPM ×2', [act('plate_bpm_double')], [], { size: '14' }))
	add(
		plate,
		'plate_bpm_resync',
		btn('Plate: beat 1 now', '⟲ BEAT 1\nPLATE', [act('plate_bpm_resync')], [], { size: '14' }),
	)
	add(
		plate,
		'plate_bpm_deck',
		btn('Plate: take the BPM of the deck', 'BPM\n⇐ DECK', [act('plate_bpm_deck')], [], { size: '14' }),
	)
	sections.push({ id: 'plate', name: 'Plate', definitions: plate })
	if (st && st.plate && st.plate.items && st.plate.items.length) {
		const pi = []
		for (const x of st.plate.items) {
			const o = { item: x.id }
			// the name comes from a value feedback through $(local:name): follows a rename in Rio
			const nameVar = [
				{
					variableType: 'feedback',
					variableName: 'name',
					feedbackId: 'plate_item_name',
					options: o,
					headline: 'Name of the element, written by Rio',
				},
			]
			add(pi, `plate_eye_${x.id}`, {
				...btn(
					`Plate: eye of ${x.name}`,
					'EYE\n$(local:name)',
					[act('plate_item_vis', { ...o, mode: 'toggle' })],
					[fb('plate_item_hidden', o, { bgcolor: RED, color: WHITE })],
					{ size: '7' },
				),
				previewStyle: { text: `EYE\n${x.name}`, size: '7', color: WHITE, bgcolor: DARK },
				localVariables: nameVar,
			})
			add(pi, `plate_f_${x.id}`, {
				...btn(
					`Plate: F of ${x.name}`,
					'F\n$(local:name)',
					[act('plate_item_fade', { ...o, mode: 'toggle' })],
					[fb('plate_item_faded', o, { bgcolor: ORANGE, color: BLACK })],
					{ size: '7' },
				),
				previewStyle: { text: `F\n${x.name}`, size: '7', color: WHITE, bgcolor: DARK },
				localVariables: nameVar,
			})
		}
		sections.push({ id: 'plate_items', name: 'Plate elements (eye, F)', definitions: pi })
	}
	// Rio 0.7.8: one row per group of the Plate — previous / next element (staged), next on air with
	// the fade, eye of the whole group; the shown element is written by Rio through $(local:name)
	const groups = plateGroupNames(st)
	if (groups.length) {
		const pg = []
		groups.forEach((g, i) => {
			const o = { group: g }
			const key = `${i + 1}`
			const nameVar = [
				{
					variableType: 'feedback',
					variableName: 'name',
					feedbackId: 'plate_group_name',
					options: o,
					headline: 'Element shown in the group, written by Rio',
				},
			]
			const hidden = [fb('plate_group_hidden', o, { bgcolor: RED, color: WHITE })]
			const row = [
				[
					'prev',
					`Plate group ${g}: previous element (staged)`,
					'◀ $(local:name)',
					'plate_group_step',
					{ dir: 'prev', mode: 'stage' },
					`◀ ${g}`,
				],
				[
					'next',
					`Plate group ${g}: next element (staged)`,
					'$(local:name) ▶',
					'plate_group_step',
					{ dir: 'next', mode: 'stage' },
					`${g} ▶`,
				],
				[
					'next_fade',
					`Plate group ${g}: next element, on air with the fade`,
					'FADE ▶\n$(local:name)',
					'plate_group_step',
					{ dir: 'next', mode: 'fade' },
					`FADE ▶\n${g}`,
				],
				[
					'eye',
					`Plate group ${g}: eye of the group`,
					'EYE\n$(local:name)',
					'plate_group_vis',
					{ how: 'vis', mode: 'toggle' },
					`EYE\n${g}`,
				],
			]
			for (const [k, name, text, a, opt, preview] of row) {
				add(pg, `plate_group_${key}_${k}`, {
					...btn(name, text, [act(a, { ...o, ...opt })], k === 'eye' ? hidden : [], { size: '7' }),
					previewStyle: { text: preview, size: '7', color: WHITE, bgcolor: DARK },
					localVariables: nameVar,
				})
			}
		})
		sections.push({ id: 'plate_groups', name: 'Plate groups', definitions: pg })
	}
	// Rio 0.7.7: one button per look — live with the fade; green on air, blue loaded in the preparation
	if (st && st.plate && st.plate.looks && st.plate.looks.length) {
		const pl = []
		for (const x of st.plate.looks) {
			const o = { look: x.id }
			add(pl, `plate_look_${x.id}`, {
				...btn(
					`Plate look: ${x.name}`,
					'$(local:name)',
					[act('plate_look', { ...o, mode: 'go' })],
					[
						fb('plate_look_preview', o, { bgcolor: 0x7a3db8, color: WHITE }),
						fb('plate_look_prep', o, { bgcolor: BLUE, color: WHITE }),
						fb('plate_look_live', o, { bgcolor: GREEN, color: WHITE }),
					],
					{ size: '14' },
				),
				previewStyle: { text: x.name, size: '14', color: WHITE, bgcolor: DARK },
				localVariables: [
					{
						variableType: 'feedback',
						variableName: 'name',
						feedbackId: 'plate_look_name',
						options: o,
						headline: 'Name of the look, written by Rio',
					},
				],
			})
		}
		sections.push({ id: 'plate_looks', name: 'Plate looks', definitions: pl })
	}

	// ---- video outputs, one by one (Rio 0.7.2)
	if (st && st.outputList && st.outputList.length) {
		const outs = []
		for (const o of st.outputList) {
			const opt = { output: String(o.n) }
			add(
				outs,
				`output_${o.n}`,
				btn(
					`Output ${o.name}`,
					`OUT\n${o.name}`,
					[act('output_one', { ...opt, mode: 'toggle' })],
					[fb('output_open', opt, { bgcolor: BLUE })],
					{
						size: '14',
					},
				),
			)
		}
		sections.push({ id: 'outputs', name: 'Video outputs', definitions: outs })
	}

	// ---- texts and PDF
	const txt = []
	if (st && st.texts.length)
		for (const t of st.texts) {
			const o = { text: String(t.n) }
			add(
				txt,
				`text_prev_${t.n}`,
				btn(`${t.name}: previous text`, `◀\n${t.name}`, [act('text_step', { ...o, dir: 'prev' })], [], { size: '14' }),
			)
			add(
				txt,
				`text_next_${t.n}`,
				btn(`${t.name}: next text`, `${t.name}\n▶`, [act('text_step', { ...o, dir: 'next' })], [], { size: '14' }),
			)
		}
	// PDF (Rio 0.7.5): which PDF = layer / column variables of the button (0 / 0 = the PDF on screen),
	// editable on a linked button (template group, see the deck); its name is written on the button
	const pdfBtn = (dir, arrow) => ({
		type: 'simple',
		name: `PDF: ${dir === 'prev' ? 'previous' : 'next'} page (layer × column, 0 = the PDF on screen)`,
		keywords: ['pdf', 'page', dir],
		style: { text: `PDF ${arrow}\n$(local:pdf)`, size: '14', color: WHITE, bgcolor: DARK },
		previewStyle: { text: `PDF ${arrow}`, size: '14', color: WHITE, bgcolor: DARK },
		steps: [{ down: [act('pdf', { layer: local('layer'), column: local('column'), cmd: dir })], up: [] }],
		feedbacks: [],
		localVariables: [
			{
				variableType: 'simple',
				variableName: 'layer',
				startupValue: 0,
				headline: 'Layer of the PDF in Rio (0 = the PDF on screen, top layer)',
			},
			{
				variableType: 'simple',
				variableName: 'column',
				startupValue: 0,
				headline: 'Column of the PDF in the deck shown in Rio',
			},
			{
				variableType: 'feedback',
				variableName: 'pdf',
				feedbackId: 'pdf_name',
				options: { layer: local('layer'), column: local('column') },
				headline: 'Name of the PDF, written by Rio (empty for the PDF on screen)',
			},
		],
	})
	presets.pdf_prev = pdfBtn('prev', '◀')
	presets.pdf_next = pdfBtn('next', '▶')
	const pdfGroup = (id, name) => ({
		id,
		type: 'template',
		name,
		presetId: id,
		templateVariableName: 'layer',
		templateValues: [{ value: 0 }],
		commonVariableValues: { column: 0 },
	})
	const textIds = txt
	if (textIds.length) sections.push({ id: 'texts', name: 'Texts', definitions: textIds })
	sections.push({
		id: 'pdf',
		name: 'PDF',
		definitions: [pdfGroup('pdf_prev', 'PDF: previous page'), pdfGroup('pdf_next', 'PDF: next page')],
	})

	// ---- stopwatches
	if (st && st.clocks.length) {
		const cl = []
		for (const c of st.clocks) {
			const o = { clock: String(c.n) }
			add(
				cl,
				`clock_${c.n}`,
				btn(
					`Stopwatch ${c.name}: start / pause`,
					v(`clock_${c.n}`),
					[act('clock', { ...o, cmd: 'toggle' })],
					[fb('clock_running', o, { bgcolor: GREEN }), fb('clock_ended', o, { bgcolor: RED })],
					{
						size: '18',
					},
				),
			)
			add(
				cl,
				`clock_reset_${c.n}`,
				btn(`Stopwatch ${c.name}: reset`, `↺\n${c.name}`, [act('clock', { ...o, cmd: 'reset' })], [], { size: '14' }),
			)
		}
		sections.push({ id: 'clocks', name: 'Stopwatches', definitions: cl })
	}

	self.setPresetDefinitions(sections, presets)
}

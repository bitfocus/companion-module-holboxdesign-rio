// Variables: $(rio:cue_playhead_name), $(rio:clock_1), $(rio:timeline_remaining)…
// Per-item variables (layers, stopwatches, texts, audio strips) follow the show.

const fmt = (s) => {
	if (s === null || s === undefined || !isFinite(s)) return ''
	const neg = s < 0
	s = Math.abs(Math.floor(s))
	const h = Math.floor(s / 3600)
	const m = Math.floor((s % 3600) / 60)
	const sec = s % 60
	const p2 = (n) => String(n).padStart(2, '0')
	return (neg ? '-' : '') + (h ? `${h}:${p2(m)}:${p2(sec)}` : `${m}:${p2(sec)}`)
}
const pct = (v) => Math.round((Number(v) || 0) * 100)
const { plateGroupNames } = require('./choices')

function definitions(st) {
	const d = {
		connected: { name: 'Rio connected (true / false)' },
		session: { name: 'Session name' },
		rio_version: { name: 'Rio version' },
		cue_playhead_number: { name: 'Next GO: cue number' },
		cue_playhead_name: { name: 'Next GO: cue name' },
		cue_next_number: { name: 'Cue after the next GO: number' },
		cue_next_name: { name: 'Cue after the next GO: name' },
		cues_running: { name: 'Running cues (numbers)' },
		timeline_name: { name: 'Timeline: name' },
		timeline_time: { name: 'Timeline: position (m:ss)' },
		timeline_remaining: { name: 'Timeline: remaining (m:ss)' },
		timeline_state: { name: 'Timeline: state (playing, paused, hold, stopped)' },
		timeline_hold: { name: 'Timeline: name of the hold it waits on' },
		bpm: { name: 'Tempo (BPM)' },
		speed: { name: 'Global speed (×)' },
		master: { name: 'Image master (%)' },
		sound: { name: 'Sound master (%)' },
		deck: { name: 'Deck shown' },
		preview: { name: 'Preview: what waits in it (layer: clip, …)' },
		preview_count: { name: 'Preview: number of layers waiting' },
		blackout: { name: 'Blackout (on / off)' },
		ftb: { name: 'FTB (on / off)' },
		outputs: { name: 'Video outputs (on / off)' },
		plate_speed: { name: 'Plate: speed (×)' },
		plate_bpm: { name: 'Plate: tempo (BPM)' },
		plate_fade: { name: 'Plate: send fade (s)' },
		plate_pending: { name: 'Plate: changes waiting to be sent live' },
		plate_direct: { name: 'Plate: Direct (on / off)' },
		plate_look: { name: 'Plate: look loaded in the preparation' },
		plate_look_live: { name: 'Plate: look on air' },
	}
	if (!st) return d
	for (const L of st.layers) {
		d[`layer_${L.n}_name`] = { name: `Layer ${L.n}: name (follows a rename in Rio)` }
		d[`layer_${L.n}_clip`] = { name: `Layer ${L.n} (${L.name}): clip playing` }
		d[`layer_${L.n}_remaining`] = { name: `Layer ${L.n} (${L.name}): time remaining` }
		d[`layer_${L.n}_opacity`] = { name: `Layer ${L.n} (${L.name}): opacity (%)` }
		d[`layer_${L.n}_autoplay`] = { name: `Layer ${L.n} (${L.name}): autoplay (clip, loop, once, prev, next, random)` }
	}
	for (const c of st.clocks) {
		d[`clock_${c.n}`] = { name: `Stopwatch ${c.n} (${c.name}): value` }
		d[`clock_${c.n}_name`] = { name: `Stopwatch ${c.n}: name` }
	}
	for (const t of st.texts) {
		d[`text_${t.n}`] = { name: `Text source ${t.n} (${t.name}): current text` }
		d[`text_${t.n}_item`] = { name: `Text source ${t.n}: number of the current text` }
	}
	for (const b of st.audio.buses) d[`bus_${b.n}_volume`] = { name: `Audio bus ${b.n} (${b.name}): volume (%)` }
	for (const i of st.audio.inputs) d[`input_${i.n}_volume`] = { name: `Audio input ${i.n} (${i.name}): volume (%)` }
	plateGroupNames(st).forEach((g, i) => {
		d[`plate_group_${i + 1}`] = { name: `Plate group ${i + 1} (${g}): element shown` }
		d[`plate_group_${i + 1}_name`] = { name: `Plate group ${i + 1}: name` }
	})
	d.pfl_volume = { name: 'PFL volume (%)' }
	return d
}

function UpdateVariableDefinitions(self) {
	self.variableDefs = definitions(self.state)
	self.setVariableDefinitions(self.variableDefs)
	self.sentValues = {} // everything is sent again
	UpdateVariableValues(self)
}

/** Sends only the variables whose value changed since the last call. */
function sendChanged(self, v) {
	const sent = self.sentValues || (self.sentValues = {})
	const changed = {}
	let any = false
	for (const k of Object.keys(v)) {
		if (sent[k] !== v[k]) {
			changed[k] = v[k]
			sent[k] = v[k]
			any = true
		}
	}
	if (any) self.setVariableValues(changed)
}

/** Name of the look loaded in the preparation ('look') or on air ('liveLook'), Rio 0.7.7. */
function lookName(st, k) {
	const P = st.plate
	const x = P && P[k] && (P.looks || []).find((L) => L.id === P[k])
	return x ? x.name : ''
}

function UpdateVariableValues(self) {
	const st = self.state
	if (!st) {
		// Rio gone: no frozen value that could look live (a countdown, the next cue…)
		const v = {}
		for (const k of Object.keys(self.variableDefs || definitions(null))) v[k] = ''
		v.connected = false
		sendChanged(self, v)
		return
	}
	const T = st.timeline
	const v = {
		connected: true,
		session: st.session,
		rio_version: st.rio,
		cue_playhead_number: st.go.playhead ? st.go.playhead.number : '',
		cue_playhead_name: st.go.playhead ? st.go.playhead.name : '',
		cue_next_number: st.go.next ? st.go.next.number : '',
		cue_next_name: st.go.next ? st.go.next.name : '',
		cues_running: st.go.running.join(' '),
		timeline_name: T ? T.name : '',
		timeline_time: T ? fmt(T.time) : '',
		timeline_remaining: T ? fmt(T.remaining) : '',
		timeline_state: !T ? 'stopped' : T.hold ? 'hold' : T.ended ? 'ended' : T.playing ? 'playing' : 'paused',
		timeline_hold: T ? T.holdName : '',
		bpm: Math.round((st.bpm || 0) * 10) / 10,
		speed: st.speed,
		master: pct(st.master),
		sound: pct(st.sound),
		deck: st.deck.name,
		pfl_volume: pct(st.audio.pfl.volume),
		preview: (st.preview || []).map((p) => `${p.name}: ${p.clip}`).join(', '),
		preview_count: (st.preview || []).length,
		blackout: st.blackout ? 'on' : 'off',
		ftb: st.ftb ? 'on' : 'off',
		outputs: st.outputs ? 'on' : 'off',
		plate_speed: st.plate ? st.plate.speed : '',
		plate_bpm: st.plate ? Math.round((st.plate.bpm || 0) * 10) / 10 : '',
		plate_fade: st.plate ? st.plate.fade : '',
		plate_pending: st.plate ? st.plate.pending : '',
		plate_direct: st.plate ? (st.plate.direct ? 'on' : 'off') : '',
		plate_look: lookName(st, 'look'),
		plate_look_live: lookName(st, 'liveLook'),
	}
	for (const L of st.layers) {
		v[`layer_${L.n}_name`] = L.name
		v[`layer_${L.n}_clip`] = L.playing ? L.clip : ''
		v[`layer_${L.n}_remaining`] = L.playing && L.remaining !== null ? fmt(L.remaining) : ''
		v[`layer_${L.n}_opacity`] = pct(L.opacity)
		v[`layer_${L.n}_autoplay`] = L.autoplay || ''
	}
	for (const c of st.clocks) {
		v[`clock_${c.n}`] = c.text
		v[`clock_${c.n}_name`] = c.name
	}
	for (const t of st.texts) {
		v[`text_${t.n}`] = t.text
		v[`text_${t.n}_item`] = t.item
	}
	for (const b of st.audio.buses) v[`bus_${b.n}_volume`] = pct(b.volume)
	for (const i of st.audio.inputs) v[`input_${i.n}_volume`] = pct(i.volume)
	plateGroupNames(st).forEach((g, i) => {
		v[`plate_group_${i + 1}`] = st.plate.items
			.filter((x) => x.group === g && x.visible)
			.map((x) => x.name)
			.join(', ')
		v[`plate_group_${i + 1}_name`] = g
	})
	sendChanged(self, v)
}

module.exports = { UpdateVariableDefinitions, UpdateVariableValues }

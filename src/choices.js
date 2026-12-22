// Dropdown choices built from Rio's state (names shown, numbers sent).
// Before the first state arrives, plain numbers 1…16 are offered; every dropdown
// also accepts a typed value (allowCustom), so a button keeps working when the
// show changes.

const range = (n, label) => Array.from({ length: n }, (_, i) => ({ id: String(i + 1), label: `${label} ${i + 1}` }))

function choices(self) {
	const st = self.state
	const named = (list, label) =>
		list && list.length
			? list.map((x, i) => ({ id: String(x.n || i + 1), label: `${x.n || i + 1}. ${x.name}` }))
			: range(16, label)
	return {
		// cues of a group numbered as in Rio's list: 3.1, 3.2 (Rio 0.7.2)
		cues:
			st && st.cues.length
				? st.cues.map((c) => ({ id: c.number, label: `${c.child ? '  ↳ ' : ''}${c.number} — ${c.name}` }))
				: range(16, 'Cue'),
		// the playhead only stops on first-level cues
		topCues:
			st && st.cues.length
				? st.cues.filter((c) => !c.child).map((c) => ({ id: c.number, label: `${c.number} — ${c.name}` }))
				: range(16, 'Cue'),
		layers: named(st && st.layers, 'Layer'),
		columns:
			st && st.deck.columns.length
				? st.deck.columns.map((c, i) => ({ id: String(i + 1), label: `${i + 1}. ${c}` }))
				: range(16, 'Column'),
		timelines:
			st && st.timelines.length
				? st.timelines.map((t, i) => ({ id: String(i + 1), label: `${i + 1}. ${t}` }))
				: range(8, 'Timeline'),
		clocks: named(st && st.clocks, 'Stopwatch'),
		texts: named(st && st.texts, 'Text'),
		// Audio tab strips: 'master', 'pfl', 'bus:<n>' (bus 1 = Media), 'input:<n>'
		strips: [
			{ id: 'master', label: 'Master' },
			...(st ? st.audio.buses : [{ n: 1, name: 'Media' }]).map((b) => ({
				id: `bus:${b.n}`,
				label: `Bus ${b.n} — ${b.name}`,
			})),
			...(st ? st.audio.inputs : []).map((i) => ({ id: `input:${i.n}`, label: `Input ${i.n} — ${i.name}` })),
			{ id: 'pfl', label: 'PFL' },
		],
		// delay effects of the show (Rio 0.7 : audio.delays) — 'all' taps every delay
		delays: [
			{ id: 'all', label: 'All delays' },
			...(st && st.audio.delays
				? st.audio.delays.map((d) => ({ id: String(d.n), label: `${d.n}. ${d.name}` }))
				: range(8, 'Delay')),
		],
		// Rio 0.7.2: every audio effect (on / off), the auxes of SEND ON AUX, each video output
		effects: st && st.audio.effects ? named(st.audio.effects, 'Effect') : range(8, 'Effect'),
		auxes: st && st.audio.auxes ? named(st.audio.auxes, 'Aux') : range(4, 'Aux'),
		outputs: st && st.outputList ? named(st.outputList, 'Output') : range(4, 'Output'),
		// Rio 0.7.6: the elements of the Plate — id sent (stable when renamed or moved), n. name shown
		plateItems:
			st && st.plate && st.plate.items && st.plate.items.length
				? st.plate.items.map((x) => ({ id: x.id, label: `${x.n}. ${x.name}${x.group ? ` (${x.group})` : ''}` }))
				: range(16, 'Element'),
		// Rio 0.7.7: the looks of the Plate — id sent (stable when renamed or moved), n. name shown
		// Rio 0.7.8: groups of the Plate — the status names the group of each element (no group list):
		// one entry per name, in the order of the list from the top (the n of /rio/plate/group/<n>)
		plateGroups: plateGroupNames(st).length
			? plateGroupNames(st).map((g, i) => ({ id: g, label: `${i + 1}. ${g}` }))
			: range(8, 'Group'),
		plateLooks:
			st && st.plate && st.plate.looks && st.plate.looks.length
				? st.plate.looks.map((x) => ({ id: x.id, label: `${x.n}. ${x.name}` }))
				: range(16, 'Look'),
		// Rio 0.7.9: the video effects of each layer — '<layer>:<k>' (k = order in the Properties of the layer)
		layerFx: (() => {
			const L = st
				? st.layers.flatMap((l) =>
						(l.fx || []).map((x) => ({ id: `${l.n}:${x.n}`, label: `${l.n}. ${l.name} › ${x.n}. ${x.name}` })),
					)
				: []
			return L.length ? L : [{ id: '1:1', label: 'Layer 1 › effect 1' }]
		})(),
		// Rio 0.7.5: the monitors of the control room, in the order they were created
		monitors:
			st && st.monitors && st.monitors.length
				? st.monitors.map((m) => ({ id: String(m.n), label: `Monitor ${m.n}` }))
				: range(4, 'Monitor'),
	}
}

/** '/rio/audio/...' prefix of a strip id. */
function stripPath(id) {
	const [k, n] = String(id || 'master').split(':')
	if (k === 'bus') return `/rio/audio/bus/${n}`
	if (k === 'input') return `/rio/audio/input/${n}`
	if (k === 'pfl') return '/rio/audio/pfl'
	return '/rio/audio/master'
}

/** State of a strip ({ volume, mute, pfl }) or null. */
function stripState(st, id) {
	if (!st) return null
	const [k, n] = String(id || 'master').split(':')
	if (k === 'bus') return st.audio.buses.find((b) => String(b.n) === String(n)) || null
	if (k === 'input') return st.audio.inputs.find((i) => String(i.n) === String(n)) || null
	if (k === 'pfl') return st.audio.pfl
	return st.audio.master
}

// Rio 0.7.9: autoplay of a layer (the icon buttons of its Properties)
const AUTOPLAY = [
	{ id: 'clip', label: 'Each clip’s own setting' },
	{ id: 'loop', label: 'Loop the playing clip' },
	{ id: 'once', label: 'Play once, then the layer turns off' },
	{ id: 'prev', label: 'Autopilot ← next clip to the left' },
	{ id: 'next', label: 'Autopilot → next clip to the right' },
	{ id: 'random', label: 'Autopilot — random clip' },
]

const ONOFF = [
	{ id: 'toggle', label: 'Toggle' },
	{ id: 'on', label: 'On' },
	{ id: 'off', label: 'Off' },
]

/** Names of the groups of the Plate, from the elements of /rio/status (Rio 0.7.8), from the top. */
function plateGroupNames(st) {
	const L = (st && st.plate && st.plate.items) || []
	return [...new Set(L.map((x) => x.group).filter(Boolean))]
}

module.exports = { plateGroupNames, choices, stripPath, stripState, ONOFF, AUTOPLAY }

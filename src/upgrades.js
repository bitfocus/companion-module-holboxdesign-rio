// Upgrade scripts — once added, never removed.

// 1.2.0 (review of 1.1.0, L1): 1.1.0 turned expression mode off on these fixed-choice dropdowns.
// A button that saved an expression there in 1.0.0 would no longer do anything: the expression is
// replaced by a fixed choice — the choice itself when the expression is just one of them
// (e.g. 'on'), otherwise the default of the option.
const FIXED = {
	mode: { choices: ['toggle', 'on', 'off'], def: 'toggle' },
	when: { choices: ['now', 'next'], def: 'now' },
	clockCmd: { choices: ['toggle', 'start', 'pause', 'reset', 'restart'], def: 'toggle' },
	dir: { choices: ['next', 'prev'], def: 'next' },
	pdfCmd: { choices: ['next', 'prev', 'first', 'last', 'page'], def: 'next' },
	what: { choices: ['cues', 'clips'], def: 'cues' },
}
const ACTIONS = {
	cues_pause: { mode: FIXED.mode },
	clips_pause: { mode: FIXED.mode },
	layer_mute: { mode: FIXED.mode },
	layer_solo: { mode: FIXED.mode },
	layer_live_only: { mode: FIXED.mode },
	outputs: { mode: FIXED.mode },
	output_one: { mode: FIXED.mode },
	audio_fx: { mode: FIXED.mode },
	audio_mute: { mode: FIXED.mode },
	audio_pfl: { mode: FIXED.mode },
	clip: { when: FIXED.when },
	clock: { cmd: FIXED.clockCmd },
	text_step: { dir: FIXED.dir },
	pdf: { cmd: FIXED.pdfCmd },
}
const FEEDBACKS = {
	paused: { what: FIXED.what },
}

/** A saved expression → a fixed choice; null when nothing has to change. */
function fixedChoice(saved, rule) {
	if (!saved || typeof saved !== 'object' || !saved.isExpression) return null
	const literal = String(saved.value ?? '')
		.trim()
		.replace(/^(['"`])(.*)\1$/, '$2')
		.trim()
	return { isExpression: false, value: rule.choices.includes(literal) ? literal : rule.def }
}

function fixList(list, rules, key) {
	const changed = []
	for (const item of list) {
		const r = rules[item[key]]
		if (!r) continue
		let touched = false
		for (const [opt, rule] of Object.entries(r)) {
			const v = fixedChoice(item.options[opt], rule)
			if (v) {
				item.options[opt] = v
				touched = true
			}
		}
		if (touched) changed.push(item)
	}
	return changed
}

function fixedChoicesInsteadOfExpressions(_context, props) {
	return {
		updatedConfig: null,
		updatedActions: fixList(props.actions, ACTIONS, 'actionId'),
		updatedFeedbacks: fixList(props.feedbacks, FEEDBACKS, 'feedbackId'),
	}
}

module.exports = [fixedChoicesInsteadOfExpressions]

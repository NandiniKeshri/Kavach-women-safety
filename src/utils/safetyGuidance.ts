import type { AssistantAnswers, SafetyRecommendation } from '../types'

/** Transparent guidance rules only. These rules do not infer or verify danger. */
export function getSafetyRecommendations(answers: AssistantAnswers): SafetyRecommendation[] {
  const recommendations: SafetyRecommendation[] = []
  if (answers.feelsUnsafe === 'yes') {
    recommendations.push({ title: 'Move toward a populated, staffed public place', reason: 'You indicated that you feel unsafe. A staffed public setting can make it easier to ask a person nearby for help.', action: 'public-place' })
    if (answers.trustedPersonAvailable) recommendations.push({ title: 'Contact someone you trust', reason: 'You said a trusted person is available. You can choose to call or message them yourself; KAVACH will not contact them.', action: 'contacts' })
    else recommendations.push({ title: 'Review the emergency numbers you configured', reason: 'You indicated that no trusted person is available. If you face immediate danger, contact your local emergency service directly.', action: 'toolkit' })
  } else if (answers.feelsUnsafe === 'unsure') {
    recommendations.push({ title: 'Pause somewhere public and check in with yourself', reason: 'You are unsure how you feel. Taking a moment in a visible, populated place can give you room to decide what to do next.', action: 'public-place' })
    if (answers.trustedPersonAvailable) recommendations.push({ title: 'Consider contacting a trusted person', reason: 'You said a trusted person is available, so a conversation may help you plan your next step.', action: 'contacts' })
  } else {
    recommendations.push({ title: 'Keep your support options within reach', reason: 'You said you do not currently feel unsafe. You can still review contacts and preparedness items when useful.', action: 'toolkit' })
  }
  if (answers.needsRoutePlan) recommendations.push({ title: 'Check official route and transport information', reason: 'You asked for help planning a safer route. Check current service information from your local transit or venue authority and choose a route that feels comfortable.', action: 'route-info' })
  return recommendations
}

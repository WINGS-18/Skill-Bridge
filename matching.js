function computeMatch(studentSkills, requiredSkills) {
  let totalWeight = 0;
  let earned = 0;
  const weak = [];
  const strong = [];
  const missing = [];
  const roadblocks = [];
  let isEligible = true;

  for (const [skill, req] of Object.entries(requiredSkills || {})) {
    const score = studentSkills[skill];
    const weight = typeof req === 'object' ? req.weight : req;
    const min = typeof req === 'object' ? (req.minimum || 0) : 0;
    
    totalWeight += weight;
    
    if (score === undefined || score === 0) {
      missing.push(skill);
      if (min > 0) {
        isEligible = false;
        roadblocks.push({ 
          skill, 
          current: 0, 
          required: min, 
          gap: min,
          weight,
          notAssessed: score === undefined
        });
      }
    } else {
      earned += weight * (score / 100);
      if (score >= 70) strong.push(skill);
      else weak.push(skill);
      
      if (score < min) {
        isEligible = false;
        roadblocks.push({ 
          skill, 
          current: score, 
          required: min, 
          gap: min - score,
          weight,
          notAssessed: false
        });
      }
    }
  }

  // Sort roadblocks prioritizing the largest/most important gaps
  roadblocks.sort((a, b) => (b.gap * b.weight) - (a.gap * a.weight));

  const matchPercent = totalWeight > 0 ? Math.round((earned / totalWeight) * 100) : 0;
  return { matchPercent, strong, weak, missing, isEligible, roadblocks };
}

module.exports = { computeMatch };

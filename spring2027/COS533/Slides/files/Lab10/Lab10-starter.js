// COS533 Lab 10 | Campus Wi-Fi alerts
// Flag a score at or above the threshold. The six scores are 10, 30, 45, 55, 75 and 95. Only 45, 75 and 95 are labeled incidents. Count each type of error separately.
// Keep solve(input) and the output field names. Use only the supplied classroom data.
// Replace each todo(...) call with your expression. Save the file and upload it.
// Output fields: falseAlarms, misses, cost.

function solve({threshold,fpCost,fnCost}) {
  const sample=[[10,false],[30,false],[45,true],[55,false],[75,true],[95,true]];
  let falseAlarms=0,misses=0;
  for (const [score,incident] of sample) {
    const alert=todo("Include scores equal to the threshold.");
    if (alert && !incident) falseAlarms++;
    if (!alert && incident) misses++;
  }
  const cost=todo("Multiply each error count by its cost and add.");
  return {falseAlarms,misses,cost};
}

function todo(hint) {
  throw new Error("Finish this step in your starter file. " + hint);
}

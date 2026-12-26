// COS533 Lab 13 | Count votes across residence halls
// Use the supplied pairwise masks to finish Hall C’s report. Sum the received reports. Release the total only if all three arrive. Use fictional counts throughout.
// Keep solve(input) and the output field names. Use only the supplied classroom data.
// Replace each todo(...) call with your expression. Save the file and upload it.
// Output fields: reports, sum, released.

function solve({a,b,c,present}) {
  // Fixed teaching masks. A single browser sees all inputs.
  const u=7,v=3,w=2;
  const reports=[a+u-w, b+v-u];
  if (present==="All halls") reports.push(todo("Balance the remaining masks with Hall C’s vote count."));
  const sum=reports.reduce((total,value)=>total+value,0);
  const released=todo("Return sum for three reports and null otherwise.");
  return {reports,sum,released};
}

function todo(hint) {
  throw new Error("Finish this step in your starter file. " + hint);
}

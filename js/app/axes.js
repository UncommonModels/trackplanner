// The stored y axis always points down. Only what is shown can be turned round.
export const fromPlanY = (doc, y) => (doc.settings.yUp ? doc.settings.workArea[1] - y : y);
export const toPlanY = fromPlanY;

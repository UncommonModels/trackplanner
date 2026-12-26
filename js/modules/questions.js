// Points that the Free-Trak standard leaves open (docs/spec-modules.md, section 1.6). Each is
// one constant, so that an answer changes one line. "Answered" ones were decided by the
// standard's owner and are now part of the published text, version 2026.12.25.

/** Q1: the slot's lower edge is what may lie at most 1/4 inch up; any web below it will do. */
export const Q1_SLOT_BOTTOM_IS_LOWER_EDGE = true;
/** Q2: printed (152, 305) and exact (152.4, 304.8) sizes are both accepted. */
export const Q2_PLATE_WIDTHS = { min: 152, max: 305 };
/** Q3, answered (Endplates 2.2): the 70 mm height is measured to the underside of the Unitrack. */
export const Q3_HEIGHT_TO_UNDERSIDE = true;
/** Q4: how far the feet adjust is not checked; T-TRAK's 101 mm is mentioned as information. */
export const Q4_FEET_ADVICE = 101;
/** Q5, answered (RP 7): straight track at the plate is not required, but this much is recommended. */
export const Q5_ADVISED_STRAIGHT = 152;
/** Q6, answered (Track 2.1): 1.0 mm is intended as the only overhang that suits Free-Trak and T-TRAK alike. */
export const Q6_SHARED_OVERHANG = 1.0;
/**
 * Q7, answered (Track 1.4): a single-track plate may meet a double-track plate as long as a track really
 * connects. It is allowed but not advised, so it gives a warning.
 */
export const Q7_SINGLE_MEETS_DOUBLE = true;
/** Q8: extra track on one side only is allowed, because the main line stays centred. */
export const Q8_ONE_SIDED_EXTRA_TRACKS = true;
/** Q9: the smallest turnout applies to both main tracks and to crossovers between them. */
export const Q9_TURNOUTS_ON_BOTH_MAINS = true;
/** Q10: no rule for grades; T-TRAK's clearances are information only. */
export const Q10_GRADE_RULE = null;
/** Q11: module width is measured square to the centre line of the outline. */
export const Q11_WIDTH_SQUARE_TO_CENTRE_LINE = true;
/** Q12: the wiring list numbers "3" twice, so its clauses are cited by name. */
export const Q12_CITE_WIRING_BY_NAME = true;

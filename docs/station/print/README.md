# Printable station artwork

Requirement: UX-008 (a pictogram target at the scanner and a floor or desk marker), with HW-007
(scan point inside the 510-915 mm read zone). Placement rules: [placement.md](../placement.md) s.2.
Recorded on the [commissioning record](../commissioning-record.md) items A5, B6 and B7.

| File                                       | What it is                                                                                                                                           | Print and fix                                                                                                                                                       |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [scan-target-a4.svg](scan-target-a4.svg)   | Scan target: the station's scan-frame picture with a worksheet inside it, an arrow from the scanner, and "Show your code here" in Bangla and English | A4, 100 % (no "fit to page"), laminated, flat under the scanner window. The frame centre (105 mm from the left, 139 mm from the top of the sheet) is the scan point |
| [floor-marker-a4.svg](floor-marker-a4.svg) | Floor marker: two footprints in a circle, arrow towards the station                                                                                  | A4, 100 %, laminated or used as the template for a non-slip floor sticker. Arrow points to the scanner; out of the walking route to the exit                        |
| [desk-marker-a4.svg](desk-marker-a4.svg)   | Desk marker: two strips with a worksheet and an arrow towards the scanner                                                                            | A4, 100 %, cut along the dashed lines, laminated, fixed to the counter edge in front of the scanner. Use where a floor marker is not possible                       |

Design rules (DOC-010 s.5 and s.15, UX-002, UX-003):

- The same literal pictures as the station screen: the scan frame is the "Show your code here"
  icon of `apps/web/src/station/ui/icons.tsx` (family `ready`), drawn in the station ink colour
  `#1f2933` on white with the same round line ends. Meaning never depends on colour.
- Pictures first. The only words are on the scan target: the research-quoted Bangla line
  `stn.s1.ready` "কোড এখানে দেখাও" (DOC-052 s.5) and its English line. The markers have no
  child-facing words, so they need no reading and no translation review; each sheet has only a
  3 mm grey print caption for staff at the foot (what the sheet is, "print at 100 %").
- No student code, name, center name or logo. The code strip on the drawn worksheet is decorative
  and cannot be read by a scanner.
- The files are plain SVG. Print them from Chrome or Edge (open the file, Print, paper A4, scale
  100 %, margins none) or from any vector editor. A Bangla font (Noto Sans Bengali, Hind Siliguri or
  Nirmala UI) must be installed for the target's Bangla line.

Status: **Nimikh provisional artwork.** It is reviewed together with the station pictograms
(`docs/product/decision-log.md` s.C) by Bangladeshi educators and in child-usability round 1
(DOC-041). Whether children aged 4-6 and 11+ find and use the target and marker unaided, and the
final scan-point height inside 510-915 mm, are tested at the pilot site (BLK-08) and recorded on the
commissioning record (B6, B7). If testing changes the artwork, replace these files and note the
change in the decision log.

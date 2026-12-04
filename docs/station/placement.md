# Station placement, safety and power

Requirements: HW-006 (screen at least 1024x768, in staff line of sight, facing away from the
entrance and guardians, speakers on), HW-007 (scan point inside the 510-915 mm read zone, counter
about 65-75 cm, tested with the youngest children; floor marker and poster at child eye level),
HW-008 (cable and electrical safety), HW-009 (power protection), HW-010 (laser and light
safety), UX-008 (pictogram target and floor or desk marker), SEC-043 (present list exposure).
Sources: DOC-016 placement and power sections, Track 3, Track 5.

Status: guidance. The heights must be tried with the youngest children of each center (OQ-042
asks for the age range) and recorded on the commissioning record.

## 1. Where

- Inside the center, at the point children pass when they arrive and leave, but not in the
  doorway itself (a queue must not block the exit).
- Within sight of a staff member's normal position, so staff see amber screens quickly.
- The station screen and the staff screen face **away** from the entrance, the window and waiting
  guardians. Nobody outside the center should read a name or the present list (SEC-043).
- Away from direct sunlight on the scanner window and the screen (glare causes mis-reads).
- Near an earthed socket so no extension lead crosses a walkway.

## 2. Height and read zone (HW-007, UX-008)

| Item                                | Target                                                                                                                                            |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scan point (where the code is held) | Inside 510 to 915 mm above the floor                                                                                                              |
| Counter or table height             | About 65 to 75 cm                                                                                                                                 |
| Scanner                             | On a fixed stand, window angled so a child holds the sheet flat under it without lifting it above eye level                                       |
| Screen                              | Centre at the eye level of a standing child of the youngest age group; at least 1024x768                                                          |
| Target                              | A pictogram target at the scanner ("hold here") and a floor or desk marker where the child stands; printable artwork in [print/](print/README.md) |
| Poster                              | At child eye level, pictures first                                                                                                                |

Print the scan target, floor marker and desk marker from [print/](print/README.md) at 100 % on
A4. Fix the target so its frame centre is the scan point, and measure that height.

Test with the youngest children who will use it: each should scan unaided at the first attempt.
Record the measured heights on the commissioning record. If a step or platform is used, it must
be stable, non-slip and out of the walking route.

## 3. Cables and electrical safety (HW-008)

- Use the PC's **rear** USB port for the scanner. Route cables behind the counter, strain-relieved
  and clipped, out of children's reach.
- No loose cables on the floor or across a walkway. Cover any that must cross with a cable cover.
- Certified power supplies only; earthed sockets; no improvised multi-plug chains.
- No small parts within reach (cable clips, labels that peel). Rounded edges on stands.

## 4. Light safety (HW-010)

- Prefer scanners with a Class 1 laser or LED aimer.
- The scanner window must not point at children's eyes when they stand at the marker.

## 5. Power protection (HW-009)

- UPS for the station PC and the router; a mini-UPS for the router/ONU if separate.
- Surge protection on the UPS input.
- UPS size only after a load survey and a supplier quote. Planning rule from DOC-016: total load
  (W) divided by power factor 0.6, plus 25 to 30% margin, for the target run time. Record the load
  survey on the site survey (section D).
- Plug the PC and router into the UPS **battery** outlets; printers and heaters never on the UPS.
- After a power cut the station must come back by itself (`pc-setup-and-kiosk.md` section 5).

## 6. Network (HW-015)

- Outbound HTTPS (port 443) only. No inbound port, no port forwarding.
- The station must work over a 1 Mbps mobile hotspot. A backup link (4G dongle or dual-WAN
  router) is recommended where the survey shows outages (OQ-024).
- Wi-Fi: use the center's private network, not a guest network with a captive portal.

## 7. Fallback drawer

Next to the station, a drawer or box with: printed paper sheets, station card, test card, spare
scanner (if the center holds one), pen. Checked at opening (OPN-07).

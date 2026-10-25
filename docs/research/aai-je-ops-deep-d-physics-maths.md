# AAI JE (Operations): Physics and Maths deep note (layer d)

For the CBT on Mon 26 Oct 2026, 07:30 IST. Part B is 50% of marks; Physics and Maths are 40% each of Part B, so about 24 questions each of 120 (the official syllabus gives the 40% figures [P]: `https://www.aai.aero/sites/default/files/examdashboard-syllabus/JE%20%28Operations%29%20Syllabus.pdf`, read 2026-10-25; the "24 each" count is from `https://learn.careerwave.org/blogdetails/aai-je-airport-operations-exam-pattern-2026`, read 2026-10-25 [S]).

Tags: [P] NCERT or AAI primary, [S] coaching or memory-paper source, [U] unverified or derived by me. "computed" = I worked it out and checked it twice (by hand and by a script, 2026-10-25). Every source below: read 2026-10-25.

## 0. What the evidence can and cannot tell you (read first)

- The stored Common Cadre 2023 memory paper (`ixambee-aai-je-common-cadre-2023-memory.pdf`, 150 questions) has **no Physics or Maths question at all**. I searched its text for physics and maths words (velocity, wavelength, matrix, integral, probability, lens, determinant, vector and others): only current-affairs hits. So it adds nothing to this layer [S, checked].
- The only stored paper with Physics/Maths text is the ICA Calicut **AAI ATC** paper (60 questions, labelled 2018 in the file name). It is an **ATC** paper and about half of it goes beyond Class XII (relativity, numerical methods, complex analysis, linear algebra). Treat it as "hard end of what can appear", not as the Operations pattern [S, my reading].
- The Operations-specific evidence is thinner: the exampyq bank of 143 Airport Operations PYQs (PYQ years shown: 2016, 2018) gives only subtopic counts to non-subscribers; question texts are mostly not visible [S].
- Official syllabus says only "Class XII level" [P]. Expect NCERT-level numericals first, with a few harder ATC-style items.

## 1. Frequency table: question types by NCERT Class XII chapter

Chapter list source: NCERT Physics Part I (8 chapters, Electric Charges and Fields to Electromagnetic Waves) and Part II (6 chapters, Ray Optics to Semiconductors): `https://ncert.nic.in/textbook/pdf/leph2ps.pdf` (contents, Reprint list, read 2026-10-25) [P]; NCERT Maths Part I (Ch 1-6) and Part II (Ch 7-13): `https://ncert.nic.in/textbook/pdf/lemh2ps.pdf` (Reprint 2026-27, read 2026-10-25) [P]. The same 14 + 13 chapters appear in the CBSE 2025-26 curriculum cited in the syllabus note. My direct fetch of ncert.nic.in PDFs with curl failed (connection reset / timeout), so I used the search tool's copy of those two prelims pages.

Counts: "ICA" = my own classification of the 60 stored ATC questions (30 Physics, 30 Maths). "AO bank" = exampyq counts for Airport Operations PYQs. "ATC 23" = Adda247 notes for 27 Dec 2023 shifts. "ATC 25" = Testbook notes for 14 Jul 2025. Blank = not reported.

### 1a. Physics

| NCERT chapter | ICA (of 30) | AO bank (of 34) | ATC 23 / ATC 25 notes | Verdict |
|---|---|---|---|---|
| Ch 9 Ray Optics | 0 | Optics 7 (shared with Ch 10) | optics 1-2 (23); "ray optics" most asked (25) | Top |
| Ch 10 Wave Optics (YDSE, single slit, polarisation) | 3 inside NCERT (Q10-12) + 5 beyond (thin film, Newton's rings, grating, optical activity, calcite) | shared with Ch 9 | wave theory 5, "moderate to hard" (25 shift 2); prism 2 (23) | Top |
| Ch 3 Current Electricity | 0 | E and M group 13 (split unknown) | "current electricity" most asked (25) | Top |
| Ch 1-2 Electrostatics, capacitors, dielectrics | 1 (Q25) | Electrostatics 2, plus dielectric items inside E and M | "electrostat" most asked (25) | Top |
| Ch 11 Dual Nature (photoelectric, de Broglie) | 3 clear (Q17, 18, 28) + X-ray, Compton, Bragg, uncertainty 5 beyond | Atomic structure 3 | modern physics 2 (23) | Top |
| Ch 8 EM Waves | 3 (Q22-24) | one visible AO item on X-rays (2018) | EM waves 2-3 (23), 2 (23 shift 2) | High |
| Ch 14 Semiconductors | 0 | | semiconductor 1 (23); "semiconductor" most asked (25) | High |
| Ch 4-5 Moving Charges, Magnetism and Matter | 2 (Q26, 27) | in E and M 13 | electromagnetism high weight (25) | Medium-High |
| Ch 6-7 EMI and AC | 0 | in E and M 13 | transformer 1 (23); alternating current (25 shift 2) | Medium |
| Ch 12-13 Atoms, Nuclei | 2 (Q7 mass-energy, Q30 quantum numbers) | Atomic structure 3 | | Medium |
| Outside Class XII: relativity | 7 (Q1-7) | | | Low-Medium [S] |
| Outside Class XII (Class XI): mechanics, SHM, thermodynamics, kinematics, units/errors | 0 | General physics 7, thermodynamics 2 | 8-9 mechanics/thermo/SHM/kinematics, units/errors 2-3 (23); kinematics, laws of motion (25) | Medium: do a 20-minute pass (section 4) |

### 1b. Maths

| NCERT chapter | ICA (of 30) | AO bank (of 39) | ATC 23 / ATC 25 notes | Verdict |
|---|---|---|---|---|
| Ch 7 Integrals + Ch 8 Application of Integrals | 4 inside NCERT (Q57-60 incl. Wallis, area) | Calculus 19 (shared Ch 5-9) | integration and differentiation 2-3 (shift 1), 6 (shift 2); integral calculus (25) | Top |
| Ch 5 Continuity and Differentiability, Ch 6 Applications of Derivatives | 4-5 (Q31-34, 41) | in Calculus 19 | as above; calculus listed first among high-weight topics (25) | Top |
| Ch 9 Differential Equations | 1 inside NCERT (Q38) + 5 beyond (exact, Wronskian, PDE, Cauchy-Euler) | in Calculus 19 | differential equations 2-3 (23 shift 1); listed high weight (25) | Top |
| Ch 3-4 Matrices and Determinants | 2 (Q44, 47) | Matrices and linear equation 4 | matrices 2 (23); | High |
| Ch 13 Probability | 0 | "events A and B relation" item seen (2018) | probability 1 (23); probability (25 shift 1) | High |
| Ch 10-11 Vectors, 3D | 0 | | vector product 2 (shift 1), 2-3 (shift 2) (23) | Medium-High |
| Ch 12 Linear Programming | 0 | | LP 2 (23 shift 1) | Medium (cheap to learn) |
| Ch 1-2 Relations/Functions, Inverse Trig | 0 | Trigonometry 2 | set theory and relations 5 (23 shift 2) | Medium |
| Complex numbers (Class XI NCERT, not Class XII) | 3 (Q53-55, complex analysis) | **Complex numbers 6** | complex numbers 2-3 and 4-5 (23); "complex number" most asked (25) | **High, learn despite being outside Class XII** |
| Other basic numerical (mensuration, ratio, interest) | 0 | 4 + 1 + 1 | mensuration, installment (25) | Covered by Part A quant |
| Outside syllabus: series convergence, numerical methods, linear algebra | 10 | Series 1 | | Low: skip |

Source URLs: ICA stored file `docs/research/aai-je-operations-sources/third-party/ica-aai-atc-physics-maths-previous-paper-2018.pdf` [S]; AO bank `https://www.exampyq.com/AAI/AO/Questions/` [S]; ATC 23 `https://www.adda247.com/engineering-jobs/aai-je-atc-exam-analysis-2022/` [S]; ATC 25 `https://testbook.com/blog/aai-je-atc-exam-analysis-2025/` [S].

### 1c. Priority order used below

Top 12 cards (Physics and Maths interleaved by value per minute): 1 Integrals and area, 2 Differentiation and applications, 3 Ray Optics, 4 Wave Optics, 5 Current Electricity, 6 Electrostatics, 7 Dual Nature, 8 Matrices and Determinants, 9 EM Waves, 10 Semiconductors, 11 Differential Equations, 12 Probability. Short extras after card 12: Complex numbers, Vectors/3D, LP, Magnetism, AC, Nuclei, Class XI basics.

## 2. Formula cards (priority order)

Every worked MCQ is in AAI style (four options, no negative marking assumed; the official sheet says nothing on negative marking in the pages I read, and the 2025 ATC analysis says none [S]; check the admit card).

### Card 1. Integrals and area (Maths Ch 7, 8) [P chapter, S frequency]

Formulas
1. Standard: integral of x^n = x^(n+1)/(n+1); of 1/x = ln|x|; of e^x = e^x; of sin x = -cos x; of cos x = sin x; of sec^2 x = tan x.
2. Definite property (King): integral a to b of f(x) dx = integral a to b of f(a+b-x) dx.
3. Even/odd: over -a to a, odd function gives 0; even gives 2 x integral 0 to a.
4. Wallis, 0 to pi/2: for sin^m x cos^n x, the value is [(m-1)(m-3)...][(n-1)(n-3)...] / [(m+n)(m+n-2)...], times pi/2 only when both m and n are even.
5. Parabola y^2 = 4ax: area between the curve and its latus rectum = 8a^2/3. Area of circle by integral = pi r^2.
6. By parts: integral u v dx = u (integral v) - integral (u' integral v) dx; e^x [f + f'] gives e^x f.

Solved MCQ (computed). The value of integral from 0 to pi/2 of sin x / (sin x + cos x) dx is
(a) pi/2 (b) pi/4 (c) 1 (d) 0.
Solution: call it I. King property gives I = integral cos x/(cos x + sin x) dx. Add: 2I = integral 1 dx = pi/2, so I = pi/4. **(b)**. Checked by numerical integration: 0.7854.

Trick: for 0 to a with f(x)/(f(x)+f(a-x)), the answer is a/2.

### Card 2. Differentiation and applications (Maths Ch 5, 6) [P chapter, S frequency]

Formulas
1. d/dx: x^n -> n x^(n-1); sin x -> cos x; cos x -> -sin x; tan x -> sec^2 x; e^x -> e^x; ln x -> 1/x; sin^-1 x -> 1/sqrt(1-x^2); tan^-1 x -> 1/(1+x^2).
2. Product (uv)' = u'v + uv'; quotient (u/v)' = (u'v - uv')/v^2; chain dy/dx = dy/du x du/dx.
3. Maxima/minima: f'(x) = 0, then f''(x) < 0 gives a maximum, f''(x) > 0 a minimum.
4. Tangent slope at a point = f'(a); normal slope = -1/f'(a). Increasing where f' > 0.
5. Rolle/Lagrange: f'(c) = [f(b) - f(a)]/(b - a). For f = px^2 + qx + r, c is the midpoint (a+b)/2 (ICA Q34 is this idea; its printed "px^3" is a typo for px^2 [U]).
6. Differentiable at a point needs continuous there; f(x) = x|x| is differentiable at 0 with f'(0) = 0 (ICA Q31); |x| is not.

Solved MCQ (computed). The local maximum value of f(x) = 2x^3 - 15x^2 + 36x + 1 is
(a) 28 (b) 29 (c) 1 (d) 36.
Solution: f' = 6x^2 - 30x + 36 = 6(x-2)(x-3). f'' = 12x - 30: at x = 2, f'' = -6 < 0 (maximum); at x = 3, f'' = +6 (minimum). f(2) = 16 - 60 + 72 + 1 = 29. **(b)** (f(3) = 28 is the minimum, the trap option). Checked twice.

Trick: for a cubic, the maximum is at the smaller root of f' and the minimum at the larger when the leading coefficient is positive.

### Card 3. Ray Optics (Physics Ch 9) [P chapter, S frequency]

Formulas
1. Mirror and lens (Cartesian sign): mirror 1/v + 1/u = 1/f; lens 1/v - 1/u = 1/f; f = R/2 for a mirror.
2. Lens maker: 1/f = (n - 1)(1/R1 - 1/R2); biconvex of equal radii: f = R/(2(n-1)) for n = 1.5 gives f = R.
3. Magnification m = v/u (lens), m = -v/u (mirror); power P = 1/f (f in metres) in dioptres; combined P = P1 + P2.
4. Snell: n1 sin i = n2 sin r; critical angle sin C = 1/n; total internal reflection when i > C.
5. Prism: n = sin((A + D)/2) / sin(A/2); small angle D = (n - 1)A.
6. Microscope/telescope: telescope M = f0/fe (normal adjustment); compound microscope M is about (L/f0)(D/fe).

Solved MCQ (computed). A biconvex lens has both radii 20 cm and refractive index 1.5. An object is 30 cm in front of it. The image is formed at
(a) 12 cm (b) 20 cm (c) 60 cm (d) 30 cm on the same side.
Solution: 1/f = 0.5 x (1/20 + 1/20) = 0.05, so f = 20 cm. With u = -30, 1/v = 1/f + 1/u = 0.05 - 0.03333 = 0.016667, v = 60 cm, real, other side. **(c)**. Checked twice.

Trick: with u between f and 2f the image is beyond 2f; u = 2f gives v = 2f and m = -1 (use it to rule out options in seconds).

### Card 4. Wave Optics (Physics Ch 10) [P chapter, S frequency]

Formulas
1. YDSE: fringe width beta = lambda D / d; position of nth bright y = n lambda D / d; path difference = d sin(theta).
2. Single slit minima: a sin(theta) = n lambda (n = 1, 2, ...); central maximum width = 2 lambda D / a.
3. Intensity: I = I1 + I2 + 2 sqrt(I1 I2) cos(phi); maximum (sqrt I1 + sqrt I2)^2.
4. Polarisation: Malus I = I0 cos^2(theta); Brewster tan(ip) = n; unpolarised through polaroid gives I0/2.
5. Coherent sources only; Huygens principle explains reflection and refraction.
6. Beyond NCERT but seen in the ICA paper (use only if time): Newton's rings dark ring D_n^2 = 4 n lambda R; grating d sin(theta) = m lambda; thin-film quarter wave coating t = lambda/(4n).

Solved MCQ (computed). In Young's experiment lambda = 600 nm, slit separation 0.30 mm, screen 1.5 m away. The fringe width is
(a) 1.5 mm (b) 3.0 mm (c) 0.3 mm (d) 6.0 mm.
Solution: beta = (600 x 10^-9)(1.5)/(0.30 x 10^-3) = 3.0 x 10^-3 m = 3.0 mm. **(b)**. Checked twice.

ICA recheck (computed) Q11, single slit: with 580 nm (printed "580mm", a typo), first minimum 5.0 mm from centre at 1 m, a = lambda D / y = (580 x 10^-9)(1)/(5 x 10^-3) = 1.16 x 10^-4 m = 0.116 mm, nearest option 0.12 mm (b). Q13 grating: d = 2 lambda / sin 30 = 2.4 x 10^-6 m; lines = 0.03/2.4 x 10^-6 = 12500 (d). Q9: D25 - D16 = 2 sqrt(lambda R)(5 - 4) = 2 sqrt(lambda R) (b).

Trick: beta doubles if D doubles or d halves; if a question gives "in water" divide beta by n.

### Card 5. Current Electricity (Physics Ch 3) [P chapter, S frequency]

Formulas
1. Ohm V = IR; R = rho L / A; power P = VI = I^2 R = V^2/R; energy in kWh = P(kW) x hours.
2. Series R = R1 + R2; parallel 1/R = 1/R1 + 1/R2; two in parallel R = R1 R2/(R1 + R2).
3. Cell: V = E - I r; I = E/(R + r); maximum power when R = r.
4. Kirchhoff: sum of currents at a node = 0; sum of emf = sum of IR around a loop.
5. Wheatstone balance P/Q = R/S; metre bridge R/S = l/(100 - l).
6. Drift velocity I = n e A v_d; resistance rises with temperature for metals: R = R0(1 + alpha dT).

Solved MCQ (computed). A 12 V battery with internal resistance 2 ohm is joined to 6 ohm and 3 ohm resistors in parallel, in series with 4 ohm. The current is
(a) 1.0 A (b) 1.5 A (c) 2.0 A (d) 3.0 A.
Solution: 6 and 3 in parallel = 18/9 = 2 ohm; plus 4 = 6 ohm; plus r = 8 ohm; I = 12/8 = 1.5 A. **(b)**. Checked twice.

Trick: parallel pair product over sum; equal resistors R in n parallel branches give R/n.

### Card 6. Electrostatics and capacitors (Physics Ch 1, 2) [P chapter, S frequency]

Formulas
1. Coulomb F = k q1 q2 / r^2, k = 9 x 10^9 N m^2 C^-2 = 1/(4 pi eps0); in a medium divide by K.
2. Field of point charge E = kq/r^2; potential V = kq/r; U of two charges = k q1 q2 / r; W = q dV; E = -dV/dr.
3. Gauss: flux = Q_enclosed/eps0; sheet E = sigma/(2 eps0); conductor surface E = sigma/eps0; between plates E = sigma/eps0.
4. Capacitor C = eps0 A/d; with dielectric C = K eps0 A/d; energy U = (1/2) C V^2 = Q^2/(2C).
5. Series 1/C = sum 1/Ci; parallel C = sum Ci.
6. Dielectric: field inside E = E0/K; dipole moment p = q x 2a; torque = pE sin(theta); P, D, E relation D = eps0 E + P.

Solved MCQ (ICA Q25, computed). Two parallel plates, each 400 cm^2, carry +/-3.56 microcoulomb. With a dielectric between them the field is 1.2 x 10^6 V/m. The dielectric constant is
(a) 2.4 (b) 4.7 (c) 6.5 (d) 8.4.
Solution: sigma = Q/A = 3.56 x 10^-6 / 0.04 = 8.9 x 10^-5 C/m^2; E0 = sigma/eps0 = 1.0056 x 10^7 V/m; K = E0/E = 1.0056 x 10^7 / 1.2 x 10^6 = 8.38. **(d) 8.4**. Checked twice.

Trick: with plates kept connected to a battery (V fixed) C goes up by K and Q goes up; with the battery removed (Q fixed) V and E drop by K.

### Card 7. Dual Nature of Radiation and Matter (Physics Ch 11) [P chapter, S frequency]

Formulas
1. Photon energy E = hf = hc/lambda; E(eV) = 1240/lambda(nm); h = 6.63 x 10^-34 J s; 1 eV = 1.6 x 10^-19 J.
2. Photoelectric (Einstein): hf = W0 + KEmax; KEmax = e V_stop; threshold f0 = W0/h.
3. de Broglie lambda = h/p = h/mv; for an electron through V volts lambda = 12.27/sqrt(V) angstrom.
4. Photon momentum p = h/lambda = E/c.
5. Number of photons per second = P / (hc/lambda).
6. Photocurrent depends on intensity; stopping potential depends on frequency, not intensity.

Solved MCQ (ICA Q28 and Q17, computed). (i) Work function 2.3 eV, stopping potential 1.3 V: lambda = 1240/(2.3 + 1.3) = 344 nm (hc = 6.63e-34 x 3e8 / 3.6 x 1.6e-19 gives 345.3 nm); option "345" (the paper prints "mm", a typo). (ii) An electron at 6 x 10^7 m/s: lambda = 6.63e-34/(9.11e-31 x 6e7) = 1.213 x 10^-11 m = 0.121 angstrom. **(a)**. Both checked twice (script and hand).

Trick: use E(eV) = 1240/lambda(nm) for every photon question; it takes five seconds. For a stopping-potential question add the eV numbers first.

### Card 8. Matrices and Determinants (Maths Ch 3, 4) [P chapter, S frequency]

Formulas
1. Inverse A^-1 = adj(A)/|A|, exists only if |A| is not 0 (same as "0 is not an eigenvalue").
2. For n x n: |kA| = k^n |A|; |adj A| = |A|^(n-1); |AB| = |A||B|; (AB)^T = B^T A^T; (AB)^-1 = B^-1 A^-1.
3. 2x2 inverse: swap the diagonal, negate the off-diagonal, divide by |A|.
4. Cayley-Hamilton for 2x2: A^2 - (trace)A + (det)I = 0.
5. Linear system: unique solution if |A| is not 0; a homogeneous system has non-trivial solutions if |A| = 0; Cramer x = Dx/D.
6. Area of triangle = (1/2)|det of [x1 y1 1; x2 y2 1; x3 y3 1]|; three points collinear if that det is 0.

Solved MCQ (computed). If A = [[1, 2], [3, 4]], then A^2 - 5A - 2I equals
(a) A (b) I (c) zero matrix (d) 2A.
Solution: trace = 5, det = 4 - 6 = -2, so by Cayley-Hamilton A^2 - 5A - 2I = 0. Direct check: A^2 = [[7, 10], [15, 22]]; 5A = [[5, 10], [15, 20]]; difference [[2, 0], [0, 2]]; minus 2I gives zero. **(c)**. Checked twice.

Trick: for a 3 x 3 matrix with |A| = 4, |adj A| = 16 and |2A| = 32; apply the power rule instead of expanding.

Note: ICA Q47 (system with unique solution) is garbled in the extracted text, so I did not solve it [U].

### Card 9. Electromagnetic Waves (Physics Ch 8) [P chapter, S frequency]

Formulas
1. c = 1/sqrt(mu0 eps0) = 3 x 10^8 m/s; c = f lambda; E0/B0 = c.
2. Wave equation E = E0 sin(kx - omega t) travels in +x; k = 2 pi/lambda; omega = 2 pi f; v = omega/k.
3. Displacement current Id = eps0 dPhi_E/dt (= eps0 A dE/dt for a capacitor).
4. Energy density u = eps0 E^2 (total, E and B halves equal); intensity I = (1/2) eps0 c E0^2; Poynting S = E x B / mu0.
5. Radiation pressure = I/c (absorbed), 2I/c (reflected).
6. Spectrum order by increasing frequency: radio, microwave, infrared, visible, ultraviolet, X-ray, gamma.

Solved MCQ (ICA Q24, computed). A plane polarised wave travels in +x in free space, E0 = 240 N/C, f = 150 MHz. Its electric field is
(a) 240 sin[(3.14)x + (9.42 x 10^8)t] (b) 240 sin[(3.14)x - (9.42 x 10^8)t] (c) 240 sin[(2.09)x + (6.27 x 10^8)t] (d) 240 sin[(2.09)x - (6.27 x 10^8)t].
Solution: lambda = c/f = 3e8/1.5e8 = 2 m; k = 2 pi/2 = 3.14 rad/m; omega = 2 pi x 1.5e8 = 9.42 x 10^8 rad/s; +x direction takes the minus sign. **(b)**. Checked twice. ICA Q23 (computed): k = 8 rad/m so lambda = 2 pi/8 = 0.785 m, option (a) 0.79 m.

Trick: "kx - omega t" means travelling toward +x; "kx + omega t" means toward -x. The sin-squared in a Poynting vector does not change k.

### Card 10. Semiconductor Electronics (Physics Ch 14) [P chapter, S frequency]

Formulas
1. n-type: donors (pentavalent), electrons majority; p-type: acceptors (trivalent), holes majority; n_e n_h = n_i^2.
2. Forward bias lowers the barrier (about 0.7 V Si, 0.3 V Ge); reverse bias widens the depletion layer; Zener works in reverse breakdown as a voltage regulator.
3. Rectifier: half-wave output frequency = f (input); full-wave = 2f.
4. Transistor: Ie = Ib + Ic; alpha = Ic/Ie; beta = Ic/Ib; beta = alpha/(1 - alpha).
5. Gates: NAND and NOR are universal; De Morgan: NOT(A + B) = A' B'; NOT(AB) = A' + B'.
6. Band gap: conductor overlap; semiconductor under about 3 eV; insulator over about 3 eV.

Solved MCQ (computed). A transistor has alpha = 0.98. Its current gain beta is
(a) 0.02 (b) 4.9 (c) 49 (d) 98.
Solution: beta = 0.98/(1 - 0.98) = 0.98/0.02 = 49. **(c)**. Checked twice.

Trick: for Boolean questions, build the truth table for the four input cases; do not simplify symbolically under time pressure.

### Card 11. Differential Equations (Maths Ch 9) [P chapter, S frequency]

Formulas
1. Order = highest derivative; degree = power of that highest derivative (when polynomial in derivatives).
2. Variables separable: dy/g(y) = f(x) dx, integrate both sides.
3. Homogeneous dy/dx = F(y/x): put y = vx.
4. Linear dy/dx + Py = Q: integrating factor IF = e^(integral P dx); solution y x IF = integral Q x IF dx + C.
5. General solution has as many constants as the order.
6. Wronskian of e^x and x e^x is e^(2x) (ICA Q36, computed: W = e^x(e^x + x e^x) - e^x(x e^x) = e^(2x), option (a)); beyond NCERT.

Solved MCQ (computed). The solution of dy/dx + y/x = x^2 is
(a) y = x^3/3 + c (b) y = x^3/4 + c/x (c) y = x^2/2 + c/x (d) y = x^4/4 + c/x.
Solution: IF = e^(ln x) = x; xy = integral x^3 dx = x^4/4 + c; y = x^3/4 + c/x. Check: y' = 3x^2/4 - c/x^2 and y/x = x^2/4 + c/x^2, sum = x^2. **(b)**. Checked twice.

Trick: to pick among options, differentiate the option and substitute; a wrong one fails in one line.

### Card 12. Probability (Maths Ch 13) [P chapter, S frequency]

Formulas
1. P(A or B) = P(A) + P(B) - P(A and B); P(not A) = 1 - P(A).
2. Conditional P(A|B) = P(A and B)/P(B); independent: P(A and B) = P(A) P(B).
3. Total probability P(A) = sum P(Ei) P(A|Ei).
4. Bayes P(Ei|A) = P(Ei) P(A|Ei) / sum P(Ej) P(A|Ej).
5. Binomial: P(X = r) = nCr p^r q^(n-r); mean np; variance npq.
6. Counting: nCr = n!/(r!(n-r)!); nPr = n!/(n-r)!.

Solved MCQ (computed). Urn I has 3 red and 2 blue balls; urn II has 2 red and 3 blue. An urn is chosen at random and a ball drawn is red. The probability it came from urn I is
(a) 0.5 (b) 0.6 (c) 0.4 (d) 0.75.
Solution: P(red|I) = 3/5, P(red|II) = 2/5. P(I|red) = (1/2)(3/5)/[(1/2)(3/5) + (1/2)(2/5)] = 0.3/0.5 = 0.6. **(b)**. Checked twice.

Trick: in Bayes with equal priors, the answer is just the favourable likelihood over the sum of likelihoods (3/(3+2) here).

### Short extras (not full cards; [U] unless stated)

- Complex numbers (Class XI, but seen often): i^2 = -1; |z| = sqrt(a^2 + b^2); conjugate product z z-bar = |z|^2; cube roots of unity 1, w, w^2 with 1 + w + w^2 = 0 and w^3 = 1; |z1 z2| = |z1||z2|; polar z = r(cos t + i sin t); De Moivre z^n = r^n (cos nt + i sin nt). ICA Q53 vertices (12i, 42i, 1-6i) print garbled; not solved.
- Vectors/3D (Ch 10, 11): a . b = |a||b| cos t; |a x b| = |a||b| sin t; area of triangle = (1/2)|a x b|; scalar triple product [a b c] = 0 for coplanar vectors; distance from a point to a plane |ax0 + by0 + cz0 + d|/sqrt(a^2 + b^2 + c^2); direction cosines satisfy l^2 + m^2 + n^2 = 1.
- Linear programming (Ch 12): solve at corner points of the feasible region; the optimum lies at a vertex; check the unbounded case with the half-plane test.
- Magnetism (Ch 4, 5): F = qvB sin t; r = mv/(qB); B at the centre of a circular loop = mu0 I/(2R); long wire B = mu0 I/(2 pi r); torque tau = NIAB sin t; Curie temperature of iron is 1043 K (ICA Q27 lists 1043 K; the answer is (d) in the paper's own options [S, matches the textbook value I know; not re-fetched, so [U]]); energy of a dipole flipped from antiparallel to parallel = 2 mu B (ICA Q26 computed: T = 2 mu B/(1.5 k) = 1.74 K, option (b)).
- EMI and AC (Ch 6, 7): emf = -dPhi/dt; motional emf = B l v; Vrms = V0/sqrt(2); XL = 2 pi f L; XC = 1/(2 pi f C); impedance Z = sqrt(R^2 + (XL - XC)^2); resonance f = 1/(2 pi sqrt(LC)); transformer Vs/Vp = Ns/Np = Ip/Is.
- Atoms and Nuclei (Ch 12, 13): E_n = -13.6/n^2 eV; 1/lambda = R(1/n1^2 - 1/n2^2), R = 1.097 x 10^7 m^-1; radius r_n = 0.529 n^2 angstrom; N = N0 (1/2)^(t/T); E = (delta m) c^2 with 1 u = 931.5 MeV; mass for 10^17 J is 10^17/(9 x 10^16) = 1.11 kg (ICA Q7, computed). For quantum number n = 4 the allowed l are 0, 1, 2, 3, so four (ICA Q30, option b).
- Class XI basics worth 20 minutes [S frequency from ATC 23]: v = u + at; s = ut + (1/2)at^2; v^2 = u^2 + 2as; projectile range R = u^2 sin(2t)/g, maximum at 45 degrees; T = 2 pi sqrt(l/g) (pendulum); T = 2 pi sqrt(m/k) (spring); work-energy W = delta KE; PV = nRT; efficiency of a Carnot engine = 1 - T2/T1 (kelvin); dimensional formulas of force MLT^-2, energy ML^2T^-2, pressure ML^-1T^-2.

## 3. Relativity (outside Class XII, seen 7 times in the ICA ATC paper) [S, computed]

Only learn this if everything above is done. Formulas: gamma = 1/sqrt(1 - v^2/c^2); length L = L0/gamma; time dilation t = gamma t0; m = gamma m0; KE = (gamma - 1) m0 c^2; velocity addition u = (u' + v)/(1 + u'v/c^2).
Computed ICA answers (script and hand): Q2 gamma at 0.8c is 1.6667, mass 2.78 x 10^-27 kg (b); Q3 v = 1.98 x 10^8 m/s (d); Q4 heart rate 65/1.25 = 52 beats/min, nearest option 50 (b) [the key may differ; U]; Q5 (0.6 + 0.4)/(1 + 0.24) = 0.806c, option 0.81c (c); Q6 KE = 0.6667 x 9.11e-31 x 9e16 = 5.47 x 10^-14 J (d).

## 4. Recheck of the "computed" Physics/Maths answers in the preliminary analysis, section 6

Source: `docs/research/aai-je-operations-preliminary-analysis.md`, section 6, items 15-22 (Physics and Maths), plus the three "computed" Quant items 11-13 which I also redid. Method: by hand first, then a bun script (2026-10-25), numbers below from the script.

| # | Question | Earlier note says | My recheck | Verdict |
|---|---|---|---|---|
| 15 | Rocket 100 m to 75 m | 1.98 x 10^8 m/s (d) | c sqrt(1 - 0.5625) = 1.984 x 10^8 | Correct |
| 16 | Work function 2.3 eV, V_stop 1.3 V | 345 nm (a), "mm" typo | hc/3.6 eV = 345.3 nm (with hc = 6.63e-34 x 3e8 and e = 1.6e-19); 344.4 with hc = 1240 | Correct |
| 17 | de Broglie, 6 x 10^7 m/s | 0.121 angstrom (a) | 0.1213 angstrom (non-relativistic; v = 0.2c so a relativistic correction would give about 0.119, still nearest to option a) | Correct |
| 18 | 10^17 J mass | 1.11 kg (b) | 1.111 kg | Correct |
| 19 | Inverse exists iff | 0 is not an eigenvalue | det not 0 equals no zero eigenvalue | Correct |
| 20 | Newton-Raphson order | 2 | quadratic convergence at a simple root | Correct |
| 21 | Integral sin^7 cos^4 over 0 to pi/2 | 16/1155 (b) | Wallis 144/10395 = 16/1155; numeric 0.0138528 equals 16/1155 = 0.0138528 | Correct |
| 22 | Area under y^2 = 4ax with latus rectum | 8a^2/3 (c) | 2 x integral 0 to a of 2 sqrt(ax) dx = 8a^2/3; numeric with a = 1 gives 2.6667 | Correct |
| 11 | a^3 + b^3 + c^3 - 3abc, 901, 903, 906 | 51490 | 2710 x 19 = 51490 | Correct |
| 12 | d + pi d = 232, area | 2464 | d = 56, area 2464 | Correct |
| 13 | Cube volume 81 sqrt(3), diagonal | 9 cm | side 3 sqrt(3), diagonal 9 | Correct |

**No wrong answers found.** Points to know, none of them errors:
- Q16 and Q18 depend on rounding choices; both land on the stated option.
- The earlier note's section 5.6 says the ICA paper has "relativity and mass-energy 7": the seven are Q1-6 (relativity) plus Q7 (mass-energy), and my count agrees. Its "optics 8" matches my Q8-15 (but note that five of those eight are outside Class XII NCERT).
- Section 5.7 says "numerical methods 4", "linear algebra 5": my count is numerical methods Q49-52 (4) and linear-algebra items Q44-48 (5), agreeing.
- Not rechecked (not "computed"): item 14 (series per paper key) and the Reasoning/Aviation items.

Other answer-key points I found while rechecking the ICA paper (all [U], computed unless noted):
- Q16 uncertainty: with delta x = h/(4 pi dp) the answer is 2.2 x 10^-6 m, which is not an option; with delta x = h/(2 pi dp) (i.e. delta x delta p = hbar) it is 4.40 x 10^-6 m, option (b). Choose (b).
- Q19 Bragg 2 d sin t = lambda: 3.137 x 10^-11 m, option (c). Q29: 2.486 x 10^-11 m, option (b) (printed "24.9 6"). Q18: 1.59 x 10^15 photons/s, option (b). Q20 Compton at 60 degrees: 0.4512 nm (c). Q21: 3.6% (c). Q10 biprism: 0.202 mm (b). Q14: 60 x 2 dm x 0.1 g/cc = 12 degrees (b or c, both print as 12). Q25: 8.4 (d). Q57 partial fractions: result is (1/2) ln(x+1) - 1/(2(x+1)) - (1/4) ln(x^2+1), matching option (d) as printed.
- Q8 thin film prints 10 nm; 580 nm would need t = 100 nm (lambda = 4 n t), so the paper has a typo [U].
- Not solved because the extraction is garbled or incomplete: Q22 (E field expression), Q47 (matrix), Q51 (table), Q53 (vertices), Q60 (double integral).

## 5. Last-hour use [U]

Order for tonight and the morning: cards 3, 4, 5, 6, 7 (Physics, about 12 of the 24), then 1, 2, 8, 11, 12 (Maths), then 9, 10, extras. Do not spend time on series, numerical methods, linear algebra or complex analysis unless everything above is done.

## 6. Limits of this note

- No Airport Operations question paper with Physics/Maths text was available to me: exampyq hides question text and answers behind a subscription; "AAI JE ATC Memory Based Question Paper" on Adda247 (`https://www.adda247.com/engineering-jobs/aai-je-atc-memory-based-question-paper`, read 2026-10-25) returned only the pattern, not the question list, in my fetch. The frequency table therefore leans on ATC data and on exampyq subtopic counts, and the split of "Electricity and Magnetism 13" among NCERT chapters is unknown [S].
- Chapter lists come from NCERT contents pages (leph2ps and lemh2ps) as returned by the search tool; I could not fetch ncert.nic.in directly (connection reset on `leph1ps`/`leph2ps`, timeout on `lemh1ps`/`lemh2ps`).
- All formulas are standard textbook content; the tag for formula cards is [P] by chapter and [U] for my selection of "the 3-6 that answer most MCQs", which is judgement.

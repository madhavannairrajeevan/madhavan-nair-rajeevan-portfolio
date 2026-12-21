# Site-Wide Proofread & Editorial Change Log (December 2026)

This document logs all editorial, spelling, grammar, punctuation, consistency, tone, acronym, and structural text updates made across UI code (`src/`) and the CMS import manifest (`scripts/data/dec-2026-manifest.ts`, `scripts/data/cv-papers.json`, `scripts/import-dec-2026.ts`).

---

## 1. Code Changes (UI Chrome, Navigation, Footer, Route Metadata)

| Page / Component | Old Text | New Text | Reason |
| :--- | :--- | :--- | :--- |
| Header Brand Wordmark (`src/components/PublicLayout.tsx`) | `Dr. Madhavan Nair Rajeevan` | `Dr. M. N. Rajeevan` | Use `Dr. M. N. Rajeevan` solely as the short logo form while keeping `Dr. Madhavan Nair Rajeevan` in headings and metadata. |
| Archive Dropdown & Nav (`src/components/PublicLayout.tsx`) | `Articles & Essays` · `"Science academy fellowships & honors"` | `Articles & Press` · `"Science academy fellowships & honours"` | Merge Press into Articles & Press; Indian/British spelling (`honours`). |
| Footer Group Heading (`src/components/PublicLayout.tsx`) | `Archive & Governance` | `More` | Client proofread label update. |
| Footer Contact Links (`src/components/PublicLayout.tsx`) | `Office Enquiries`, `Contact & Request a Meeting` | `Contact`, plus `Feedback & Questions` (`/contact?tab=feedback`) | Standardize the Contact label everywhere and link Feedback & Questions. |
| Home Hero Portrait Caption (`src/pages/HomePage.tsx`) | `Vice-Chancellor, Atria University, Bengaluru · Bengaluru, India` | `Vice-Chancellor, Atria University, Bengaluru, India` | Avoid repeating the city name via `formatInstitutionLocation()`. |
| Home Hero Statement (CMS via Home) | `...advancing monsoon science...` | `...advancing monsoon research...` | Exact client edit in `Website comments.docx`. |
| Home Hero Secondary Button (`src/pages/HomePage.tsx`) | `Biography & CV` | `Biography` | CV download removed unless requested by client. |
| Home Awards Eyebrow & Link (`src/pages/HomePage.tsx`) | `01. Honors & Fellowships` (max 4 items) | `01. Honours & Fellowships` (8 primary items) + `Other honours and recognition →` | British/Indian spelling + show updated fellowships/memberships + link to `/awards#honours`. |
| Home Contact Banner (`src/pages/HomePage.tsx`) | `Office of the Vice Chancellor` | `Office of the Vice-Chancellor` + `Feedback & Questions` CTA button | Hyphenate `Vice-Chancellor`; add direct Feedback & Questions link. |
| About Sidebar (`src/pages/AboutPage.tsx`) | `View Official CV (PDF)` download block; `Contact & Office Enquiries →` | CV download removed; `Contact →`; `DD Month YYYY` formatted metrics date | Match Section 7 and Section 9 rules. |
| Research & Publications (`src/pages/PublicationsPage.tsx`) | `Research Programs`, `Read program overview` | `Research Programmes` (cards & tabs updated to CV Section 12 headings), `View related publications` | British/Indian spelling (`programmes`), 20 items per page. |
| Articles & Press (`src/pages/ArticlesPage.tsx`, `src/routes/articles/*`) | `Articles & Essays`, keyword filter box, `YYYY-MM-DD` date | `Articles & Press`, filter box removed, `DD Month YYYY` date, outlet + type label + `Read at <Outlet> →` | Sections 3.1–3.2 + uniform date format. |
| Media (`src/pages/MediaPage.tsx`, `src/routes/media/*`) | Tabs `Videos · Photos · Press`; `YYYY-MM-DD` dates | Tabs `Videos · Photos`; `DD Month YYYY` dates; old `/media?tab=press` and `/media/<press-slug>` redirect to `/articles` | Sections 3.1 & Section 9 date uniformity. |
| Blog (`src/pages/BlogPage.tsx`) | `YYYY-MM-DD` date | `DD Month YYYY` date (`formatDisplayDate`) | Uniform date format across every public page. |
| Contact (`src/pages/ConnectPage.tsx`, `ConnectSidebar.tsx`, `MeetingRequestForm.tsx`) | `Contact & Request a Time Slot`, `Vice Chancellor’s Office` | `Contact`, `Vice-Chancellor’s Office`, third tab `Feedback & Questions` | Hyphenated `Vice-Chancellor`, uniform `Contact` heading, Section 8 tab. |
| Privacy & Sitemap (`src/pages/LegalPages.tsx`, `src/routes/sitemap.tsx`, `src/lib/seo.ts`) | `Vice Chancellor`, `research programs`, `Articles & Essays`, `national honors`, `and CV download` | `Vice-Chancellor`, `research programmes`, `Articles & Press`, `national honours`, `Contact` | British/Indian spelling, hyphenation, updated labels. |

---

## 2. Imported Content & CMS Proofread Changes (`scripts/data/dec-2026-manifest.ts` & `scripts/import-dec-2026.ts`)

| Item / Section | Old Text | New Text | Reason |
| :--- | :--- | :--- | :--- |
| Profile `designation` & `highlights[0]` | `Vice Chancellor, Atria University...` | `Vice-Chancellor, Atria University...` | Hyphenated `Vice-Chancellor`. |
| Profile `shortName` | `Dr. Madhavan Nair Rajeevan` | `Dr. M. N. Rajeevan` | Short logo form. |
| Profile `biographyParagraphs`, `careerMilestones`, `officeAddressDisplay` | `Vice Chancellor`, `modeling`, `programs` | `Vice-Chancellor`, `modelling`, `programmes` | British/Indian spelling and hyphenation. |
| Profile `scholarMetrics` & `highlights[3]` | `210 Papers · 23,413 Citations · h-Index 68` (`08 December 2026`) | `210 Papers · 23,510 Citations · h-Index 69 · i10-Index 188` (`21 December 2026`) | Updated Scholar metrics per Section 1.4. |
| Video `med-yt-23` | `NSSS 2024 - Public lecture by Prof. M. Rajeevan - "Impacts of Climate Change on Indian Moonsoons"` | `NSSS 2024 — Public Lecture by Prof. M. Rajeevan: “Impacts of Climate Change on Indian Monsoons”` (note: duplicate shorter clip `med-yt-22` unpublished) | Fixed typo `Moonsoons -> Monsoons`, sentence casing, deduplicated NSSS 2024 upload. |
| Video `med-yt-09` | Duplicate upload of `CSIR SRTP - 2020 Eminent Scientist Lecture` | Marked `unpublished` (consolidated into `med-yt-05`) | Removed duplicate CSIR-SRTP 2020 talk entry. |
| Video `med-yt-18` | `Top Scientist Slams Delhi's Cloud Seeding As A 'Ridiculous' Farce \| Delhi Air Pollution News Updates` | `Interview on cloud seeding in Delhi (India Today)` | Neutral, formal tone per Section 9. |
| Videos `med-yt-08`, `med-yt-12`, `med-yt-17` | Abbreviated `MoES` / `Dr MN Rajeevan` / `Dr. Madhavan Rajeevan` | Expanded `Ministry of Earth Sciences (MoES)` and full `Dr. Madhavan Nair Rajeevan` / `Dr. M. N. Rajeevan` | Acronym expansion and name consistency. |
| Gallery Awards (`gal-mnr-053, 054, 096, 055`) | Four separate titles | `Awards — Photo 1` to `Awards — Photo 4` (captions preserved) | Section 5 event grouping. |
| Gallery Retirement (`gal-mnr-032, 033, 034`) | `Felicitation on the retirement` + `(Photo 1/2)` | `Retirement — Photo 1` to `Retirement — Photo 3` (captions preserved) | Section 5 event grouping. |
| Gallery MoES Foundation Day (`gal-mnr-040..049, 094`) | Mixed `MoES foundation 2017`, `MoESfoundationday`, unnumbered | `MoES Foundation Day — Photo 1` to `MoES Foundation Day — Photo 11` | Section 5 event grouping and typo fix (`MoESfoundationday`). |
| Gallery `gal-mnr-079` | Category `Institutional Leadership`; `Felicitation Following Academic Lecture` | Category `Scientific Conferences`; `Felicitation Following Academic Lecture — University of Hyderabad` | Moved to Conferences with institution caption. |
| Gallery `gal-mnr-004` | `...PSG college Coimbatore` | `Chief Guest at the Convocation Day of PSG College, Coimbatore` | Capitalisation & punctuation. |
| Gallery `gal-mnr-005` | `At the 25th Foundation day of NCPOR Goa` | `At the 25th Foundation Day of NCPOR, Goa` (expanded in caption) | Capitalisation & acronym expansion. |
| Gallery `gal-mnr-018` | `At the US Marine Science and Tech` (truncated) | `At the US Marine Science and Technology Delegation Meeting` | Completed truncated caption. |
| Gallery `gal-mnr-025`, `031`, `035`, `058`, `061`, `062`, `073`, `074`, `075` | Abbreviations (`IITM`, `CMLRE`, `MoES`, `IMD`, `PAMC AS`, `Hon Min`, missing periods) | Expanded first-use acronyms & formal punctuation | Acronym expansion & grammar. |
| Gallery `gal-mnr-028` | `Delivering a talk on Arctic Climate and Indian monsoon at NCPOR` | `Delivering a talk on Arctic Climate and the Indian Monsoon at NCPOR` | Article/grammar fix. |
| Gallery `gal-mnr-051` | `Participating the Arctic Council Meeting...` | `Participating in the Arctic Council Meeting at Rovaniemi, Finland (2019)` | Missing preposition (`in`). |
| Gallery `gal-mnr-063`, `066` | `Dr. Asahiko Taira,the President...` · `Prof Rajat Moona the Director...` | Added missing spaces/commas/periods (`Prof. Rajat Moona, Director of IIT Gandhinagar`) | Punctuation. |
| Gallery `gal-mnr-069` | `San DIego` | `San Diego` | Capitalisation typo. |
| Gallery `gal-mnr-072` | `Shri Venkata Naidu` | `Shri M. Venkaiah Naidu` | Corrected factual name (**flagged below for approval**). |
| Resources (`rsc-ppt-027`, `rsc-ppt-032`) | `Programs` / `Program` | `Programmes` / `Programme` | British/Indian spelling. |
| Talks (`talk-atria-convocation`, `talk-ims-keynote`) | `Vice Chancellor`, `modeling` | `Vice-Chancellor`, `modelling` | Hyphenation & British/Indian spelling. |
| Resource `rsc-official-cv` | `published` | `unpublished` | Section 7 request. |
| Paper `cvNo 155` | CV listed `2007` | Set publication year `2008`, DOI `10.1002/joc.1640` | Known CV year correction specified in task. |

---

## 3. Items Flagged Separately for Client Approval (Facts, Dates, Titles, Names)

1. **Fellowship Years (`[CONFIRM YEAR]`)**:
   - **Fellow, Indian National Science Academy (INSA)**: Client comments state **2016**; existing website stated **2014**. Updated to **2016** pending confirmation.
   - **Fellow, National Academy of Sciences, India (NASI)**: Client comments state **2016**; existing combined record stated **2012**. Separated into distinct NASI record with **2016** (keeping IASc at **2012**) pending confirmation.
2. **Book Years (`[CONFIRM YEAR]`)**:
   - ***Observed Climate Variability and Change over the Indian Region*** (Springer): Client comments say **2017**; CV & Springer catalog say **2016**. Currently set to **2016**; please confirm.
   - ***Social and Economic Impact of Earth Sciences*** (Springer): Client comments say **2023**; CV & existing website say **2022**. Currently set to **2022**; please confirm.
3. **Article Date (`[DATE TO VERIFY]`)**:
   - ***"Predicting extreme rainfall events using probabilistic forecasts"*** (*The Hindu*, syndicated on Inkl): Comments note *"December 2023 (date to verify)"*. Inkl index indicates **23 December 2023** (`2023-12-23`); please confirm exact print date in *The Hindu*.
4. **Factual Name & Spelling Corrections**:
   - Gallery `gal-mnr-072`: Updated `"Shri Venkata Naidu"` (former Vice President of India) to `"Shri M. Venkaiah Naidu"`.
   - Award `hon-doc-sathyabama`: Standardized `"Satyabhama University"` (in CV PDF) to `"Sathyabama University"` (matching gallery photo `gal-mnr-052`).
   - Gallery `gal-mnr-059` / `060`: Captions say *"Asian School of Journalism Chennai"* — left unchanged in case distinct from *Asian College of Journalism (ACJ)*; please confirm if this should read *Asian College of Journalism*.
5. **Truncated Caption Reconstructed**:
   - Gallery `gal-mnr-018`: Was `"At the US Marine Science and Tech"`; expanded to `"At the US Marine Science and Technology Delegation Meeting"`. Please confirm exact event title if different.
6. **Merged Duplicate Talk Videos**:
   - Unpublished `med-yt-09` (`YJI1tvLQZEM`, duplicate CSIR-SRTP 2020 stream, keeping `med-yt-05`).
   - Unpublished `med-yt-22` (`Tr9zxo2tsxc`, 12-min partial clip of NSSS 2024 Public Lecture, keeping full 60-min lecture `med-yt-23`).
7. **External Links Verification Notes**:
   - `https://www.newindianexpress.com/india/2022/Jul/25/interview--big-polluters-must-step-up-climate-effortsmadhavan-rajeevan-2480690.html` returned HTTP 403 Cloudflare challenge to automated fetch and did not return an exact headline hit via web index; kept per client table — please spot-check in browser.
   - `https://www.facebook.com/madhavannair.rajeevan/` returned HTTP 400 to server fetch (standard Facebook anti-bot wall for unauthenticated scrapers).
   - `https://link.springer.com/...`, `https://www.thequint.com/...`, `https://india.mongabay.com/...`, `https://dailypioneer.com/...`, `https://www.newindianexpress.com/...` are Cloudflare/bot-gated to server fetch (`403`/`Challenge`); Elsevier/Indian Express/Financial Express/Rediff/Hindustan Times/Economic Times/Asianet/Vimeo/YouTube/ACJ returned HTTP 200 and metadata matched. IMD Monograph URLs & Moneycontrol timed out/errored in Node TLS/network check (IMD monographs & Moneycontrol confirmed via web search).

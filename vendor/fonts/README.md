# Self-hosted fonts

Removes the runtime request to Google Fonts. Files are from npm (`@fontsource/*`, SIL OFL-1.1; license texts alongside):

| Package | Version | npm `dist.integrity` (verified) |
|---|---|---|
| @fontsource/cairo | 5.3.1 | sha512-cjV/QYOluvnLPCMma+gsMsHvNCnz++q9sEZrJlm0BMKT0JY+2MMr6AaaWOufVQxKxLQD4oXwvxEg/g2gGPilRg== |
| @fontsource/ibm-plex-mono | 5.3.2 | sha512-FTiS2Eikv25AeMo5qslJhEAV4VWzREQE37VzgXCd3ekccNCGaegEhJdj+rPTvAIxNbshImF1GzOcLFQR9d6T/w== |
| @fontsource/ibm-plex-sans-arabic | 5.3.1 | sha512-MGCFBnmbHH3AAsJCVVQE6MteuXGHhTub4RiRkgWog/Gqso7U1tGVQfH7Y6QgxKaF5am/b3i4g1wMvA/OpKuafw== |

Only the `arabic` and `latin` subsets and the weights the site used are included. `fonts.css` is generated from the packages' own CSS (same `unicode-range`).

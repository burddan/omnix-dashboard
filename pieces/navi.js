// navi: o símbolo (jreeee/dotfiles · misc/neofetch-ascii/lain-solid)
// com rajadas de interferência de sinal (pieces/glitch.js).
import { glitch } from './glitch.js';

const ART = [
  "                 .=.",
  "                 '='",
  "                 ___",
  "      .**.   .*MWWWWWM*.   .**.",
  "    .MWv\"' *MWW'\"\"\"\"\"'WWM* '\"vWM.",
  "  .MW\"´  .WW.´         `.WW.  `\"WM.",
  ".MW\"     MW/   .*MWM*.   \\WM     \"MW.",
  "MW:     .WW    MWWWWWM    WW.     :WM",
  "WW*     'WM    WWWWWWW    MW'     *MW",
  " \"WM.    WW\\   \"*WWW*\"   /WW    .MW\"",
  "   ':W*. 'WWM.         .MWW' .*W:'",
  " .=. `\"WW `*WWWv.   .vWWW*´ WW\"´ .=.",
  " '='        `\"*WW   WW*\"´        '='",
  "               WW   WW",
  "               WW   WW",
  "       oM.    ,WW   WW.    .Mo",
  "       `*WM*-*WW'   'WW*-*MW*´",
  "          `\"-\"´       `\"-\"´",
].join('\n');

// a cada 3s, no mesmo ritmo do brilho do orangepi5 (que passa de 0.5 a 2.5 a cada 3s);
// start 2.6: a rajada (0.75s) cabe na folga entre um brilho e outro, os dois nunca juntos
export default glitch(ART, { name: 'navi', every: 3, start: 2.6 });

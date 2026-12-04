/* ---------------------------------------------------------
   LinzAG Monitor – ULTIMATE COMBINED (Maxi, Midi, Mini, LED Wall)
   (Features: Dynamic Filters, Orange LED (#FF9900), Direction Filter, Skyfont, Zeitanzeige, Sensor-Filter)
   --------------------------------------------------------- */

const LINE_COLORS = { 
  "1": "#EE3A80", "2": "#C67DB5", "3": "#A4238F", "3a": "#A4238F", "4": "#C40653", 
  "11": "#E1771E", "12": "#159655", "17": "#E1771E", "18": "#008DD0", "19": "#E9639F", 
  "25": "#BD8B30", "26": "#008DD0", "27": "#819C4E", "33": "#AF7B86", "33a": "#AF7B86", 
  "38": "#E1771E", "41": "#D2232B", "43": "#33A0C4", "45": "#D2232B", "46": "#33A0C4", 
  "50": "#00CC00", "70": "#955336", "71": "#955336", "72": "#955336", "73": "#955336", 
  "77": "#955336", "101": "#DBAF3B", "102": "#48A643", "103": "#48A643", "104": "#DBAF3B", 
  "105": "#48A643", "106": "#48A643", "107": "#DBAF3B", "108": "#DBAF3B", "191": "#48A643", 
  "192": "#DBAF3B", "194": "#48A643", "150": "#DBAF3B", "N82": "#C67DB5", "N83": "#008DD0", "N84": "#C40653",
  "SE": "#FF9900"
};

const STANDARD_ROUTES = {
  '1': ['Auwiesen', 'Universität'], 
  '2': ['solarCity', 'Universität'],
  '3': ['Landgutstraße', 'Trauner Kreuzung P&R', 'Trauner Kreuzung'], 
  '4': ['Landgutstraße', 'Schloss Traun'],
  '50': ['Pöstlingberg', 'Hauptplatz'], 
  'N82': ['solarCity', 'Universität'],
  'N84': ['Hauptbahnhof', 'Schloss Traun'], 
  '11': ['Pichlinger See','Sporthalle Leonding'],
  '12': ['Karlhof', 'Hafenportal', 'Auwiesen'], 
  '13': ['Karlhof', 'Pichlinger See'], 
  '17': ['Hitzing', 'Fernheizkraftwerk'], 
  '19': ['Pichlinger See', 'Fernheizkraftwerk'], 
  '25': ['Oed', 'Karlhof'],
  '26': ['St. Margarethen', 'Stadion'], 
  '27': ['Fernheizkraftwerk', 'Chemiepark'],
  '33': ['Riesenhof', 'Pleschinger See'], 
  '33a': ['Rudolfstraße', 'Plesching'],
  '38': ['Rudolfstraße', 'Jäger im Tal'], 
  '41': ['Hessenplatz', 'Baintwiese'],
  '43': ['Hessenplatz', 'Stadtfriedhof', 'Stadtfriedhof Linz'], 
  '45': ['Froschberg', 'Stieglbauernstraße'],
  '46': ['Hafenportal', 'Froschberg'], 
  '70': ['Stadtfriedhof', 'Schiffswerft'],
  '71': ['Baintwiese', 'Industriezeile'], 
  '72': ['Schiffswerft', 'Stadtfriedhof'],
  '73': ['Fernheizkraftwerk', 'Baintwiese'], 
  '77': ['Universität', 'Hauptbahnhof', 'Universität Nord'],
  '108': ['Simonystraße', 'Lunzerstraße Ost']
};


/* Haltestellen-Schild (österreichisches Verkehrszeichen „Haltestelle“), selbst gezeichnet – kein Nachladen von fremden Servern */
const STOP_SIGN = "data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='47' fill='%23ffd21f' stroke='%23008c4a' stroke-width='9'/%3E%3Cpath d='M31 24h11v21h16V24h11v52H58V55H42v21H31z' fill='%23008c4a'/%3E%3C/svg%3E";

/* Fahrzeug-Symbol je Linie (für "Abfahrt jetzt" in Midi und Mini)
   1–9, 50, N82, N84 = Straßenbahn · 40–49 = Oberleitungsbus · 101–199, N83 = Citybus · sonst Autobus */
const vehicleIcon = (line) => {
  const l = String(line || "").toUpperCase().replace(/\s+/g, "");
  if (l === "N82" || l === "N84") return "mdi:tram";
  if (l === "N83") return "mdi:van-passenger";
  const n = parseInt(l, 10);
  if (isNaN(n)) return "mdi:bus";
  if ((n >= 1 && n <= 9) || n === 50) return "mdi:tram";
  if (n >= 40 && n <= 49) return "mdi:bus-electric";
  if (n >= 101 && n <= 199) return "mdi:van-passenger";
  return "mdi:bus";
};

// LED-Raster der Haltestellen-Säule: 24 Zeichen, Zeichenfeld 10 x 16 Punkte, Glyphe 8 x 14 Punkte
const STELE_COLS = 24;
const STELE_PIX_W = 8;                // ein Feld hat 8 x 16 LED-Plättchen (wie an der echten Anzeige)
const STELE_PIX_H = 16;
const STELE_CELL_GAP = 3;             // dunkle Fuge zwischen den Feldern (in Plättchen)
const STELE_CELL_W = STELE_PIX_W + STELE_CELL_GAP;
const STELE_CELL_H = STELE_PIX_H + STELE_CELL_GAP;
const STELE_PANEL = 0.6;              // das Feld ist etwas größer als die Plättchen-Matrix
const STELE_STRIKE_ROW = 7;           // Durchstreichen: Zeile 7-8 (Höhe der Zeichenmitte)
const STELE_MIN_W = 3;                // Abfahrtsminuten: Feld 22-24
const STELE_DOT_ASPECT = 1;           // 1 = quadratische LED-Plättchen
// Aussehen der LED-Anzeige:
//   fill     Größe der leuchtenden Plättchen (0-1, kleiner = mehr Abstand)
//   grid     Helligkeit der unbeleuchteten Plättchen (0 = aus)
//   gridFill Größe der unbeleuchteten Plättchen
//   glow     Stärke des Leuchtens um die Schrift
const STELE_LOOK = { fill: 0.80, grid: 0.11, gridFill: 0.80, glow: 1.2 };
// 8x16-LED-Schrift wie an der echten Anzeige: 16 Zeilen je Zeichen, jede Zeile = 8 Bits (links = höchstes Bit).
// Striche 2 Pixel dick, Rundungen oben/unten 2 Reihen dick; Großbuchstaben/Ziffern 14 Zeilen hoch, Zeile 14-15 Unterlänge.
// Kleinbuchstaben, A, C, N, W, Stern und Bindestrich nach Fotos der echten Anzeige abgezählt.
const STELE_FONT = {
  "0": [60,126,231,195,195,195,195,195,195,195,195,231,126,60,0,0],
  "1": [6,14,30,62,118,6,6,6,6,6,6,6,6,6,0,0],
  "2": [60,126,231,195,3,7,14,28,120,240,192,192,255,255,0,0],
  "3": [60,126,231,195,3,7,62,62,7,3,195,231,126,60,0,0],
  "4": [6,14,14,30,62,54,118,102,255,255,6,6,6,6,0,0],
  "5": [255,255,192,192,192,252,254,7,3,3,195,231,126,60,0,0],
  "6": [30,62,112,224,192,192,252,254,199,195,195,231,126,60,0,0],
  "7": [255,255,3,7,6,14,28,24,56,48,48,48,48,48,0,0],
  "8": [60,126,231,195,195,231,126,126,231,195,195,231,126,60,0,0],
  "9": [60,126,231,195,195,227,127,63,3,3,7,14,124,120,0,0],
  "A": [24,60,126,231,195,195,195,195,255,255,195,195,195,195,0,0],
  "B": [252,254,199,195,195,199,254,254,199,195,195,199,254,252,0,0],
  "C": [62,127,227,192,192,192,192,192,192,192,192,227,127,62,0,0],
  "D": [248,252,206,199,195,195,195,195,195,195,199,206,252,248,0,0],
  "E": [255,255,192,192,192,192,254,254,192,192,192,192,255,255,0,0],
  "F": [255,255,192,192,192,192,254,254,192,192,192,192,192,192,0,0],
  "G": [62,127,227,192,192,192,192,223,223,195,195,227,127,63,0,0],
  "H": [195,195,195,195,195,195,255,255,195,195,195,195,195,195,0,0],
  "I": [126,126,24,24,24,24,24,24,24,24,24,24,126,126,0,0],
  "J": [63,63,3,3,3,3,3,3,3,3,195,231,126,60,0,0],
  "K": [195,199,206,220,216,248,240,240,248,220,204,206,199,195,0,0],
  "L": [192,192,192,192,192,192,192,192,192,192,192,192,255,255,0,0],
  "M": [195,231,255,219,219,219,219,195,195,195,195,195,195,195,0,0],
  "N": [195,195,227,227,243,243,219,219,207,207,199,199,195,195,0,0],
  "O": [60,126,231,195,195,195,195,195,195,195,195,231,126,60,0,0],
  "P": [252,254,199,195,195,199,254,252,192,192,192,192,192,192,0,0],
  "Q": [60,126,231,195,195,195,195,195,195,219,223,239,127,63,0,0],
  "R": [252,254,199,195,195,199,254,252,206,199,195,195,195,195,0,0],
  "S": [62,127,227,192,192,224,124,62,7,3,3,199,254,124,0,0],
  "T": [255,255,24,24,24,24,24,24,24,24,24,24,24,24,0,0],
  "U": [195,195,195,195,195,195,195,195,195,195,195,231,126,60,0,0],
  "V": [195,195,195,195,195,195,195,227,103,118,62,60,28,24,0,0],
  "W": [195,195,195,195,195,195,195,219,219,219,219,255,231,195,0,0],
  "X": [195,195,195,231,126,60,60,60,126,102,231,195,195,195,0,0],
  "Y": [195,195,195,195,231,126,60,24,24,24,24,24,24,24,0,0],
  "Z": [255,255,3,7,14,12,28,56,112,96,224,192,255,255,0,0],
  "Ä": [102,102,0,24,60,126,231,195,195,255,255,195,195,195,0,0],
  "Ö": [102,102,0,60,126,231,195,195,195,195,195,231,126,60,0,0],
  "Ü": [102,102,0,195,195,195,195,195,195,195,195,231,126,60,0,0],
  "a": [0,0,0,0,59,127,195,195,195,195,195,199,127,59,0,0],
  "b": [192,192,192,192,220,254,231,195,195,195,195,231,254,220,0,0],
  "c": [0,0,0,0,62,127,227,192,192,192,192,227,127,62,0,0],
  "d": [3,3,3,3,59,127,195,195,195,195,195,199,127,59,0,0],
  "e": [0,0,0,0,60,126,195,195,255,255,192,227,126,60,0,0],
  "f": [30,63,51,48,48,252,252,48,48,48,48,48,48,48,0,0],
  "g": [0,0,0,0,59,127,195,195,195,199,127,59,3,3,126,60],
  "h": [192,192,192,192,222,255,231,195,195,195,195,195,195,195,0,0],
  "i": [24,24,0,0,24,24,24,24,24,24,24,24,24,24,0,0],
  "j": [12,12,0,0,12,12,12,12,12,12,12,12,12,12,124,56],
  "k": [192,192,192,192,199,206,220,248,240,248,220,206,199,195,0,0],
  "l": [96,96,96,96,96,96,96,96,96,96,96,102,126,60,0,0],
  "m": [0,0,0,0,238,255,219,219,219,219,219,219,219,219,0,0],
  "n": [0,0,0,0,222,255,231,195,195,195,195,195,195,195,0,0],
  "o": [0,0,0,0,60,126,195,195,195,195,195,195,126,60,0,0],
  "p": [0,0,0,0,220,254,195,195,195,227,254,220,192,192,192,192],
  "q": [0,0,0,0,59,127,195,195,195,199,127,59,3,3,3,3],
  "r": [0,0,0,0,222,255,227,192,192,192,192,192,192,192,0,0],
  "s": [0,0,0,0,60,126,195,112,56,28,14,199,126,60,0,0],
  "t": [48,48,48,252,252,48,48,48,48,48,48,51,63,30,0,0],
  "u": [0,0,0,0,195,195,195,195,195,195,195,231,126,60,0,0],
  "v": [0,0,0,0,195,195,195,195,195,195,231,126,60,24,0,0],
  "w": [0,0,0,0,195,195,195,195,219,219,255,231,102,102,0,0],
  "x": [0,0,0,0,195,231,126,60,24,24,60,126,231,195,0,0],
  "y": [0,0,0,0,195,195,195,195,195,195,231,127,63,3,126,60],
  "z": [0,0,0,0,255,255,7,14,28,56,112,224,255,255,0,0],
  "ä": [0,195,195,0,59,127,195,195,195,195,195,199,127,59,0,0],
  "ö": [0,102,102,0,60,126,195,195,195,195,195,195,126,60,0,0],
  "ü": [0,102,102,0,195,195,195,195,195,195,195,231,126,60,0,0],
  "ß": [60,126,195,195,198,220,206,195,195,195,195,206,222,216,192,192],
  ".": [0,0,0,0,0,0,0,0,0,0,0,0,24,24,0,0],
  ",": [0,0,0,0,0,0,0,0,0,0,0,0,24,56,48,48],
  "-": [0,0,0,0,0,0,254,254,0,0,0,0,0,0,0,0],
  "+": [0,0,0,24,24,24,255,255,24,24,24,0,0,0,0,0],
  "*": [0,0,0,195,102,60,255,60,102,195,0,0,0,0,0,0],
  "/": [3,7,6,14,12,28,24,56,48,112,96,224,192,192,0,0],
  ":": [0,0,0,24,24,0,0,0,0,0,24,24,0,0,0,0],
  "(": [14,30,56,48,48,48,48,48,48,48,48,56,30,14,0,0],
  ")": [112,120,28,12,12,12,12,12,12,12,12,28,120,112,0,0],
  "&": [56,60,124,108,124,120,112,112,251,223,206,238,127,59,0,0],
  "'": [24,24,24,24,24,0,0,0,0,0,0,0,0,0,0,0],
  "!": [24,24,24,24,24,24,24,24,24,24,0,0,24,24,0,0],
  "?": [60,126,231,195,3,7,14,28,24,24,0,0,24,24,0,0],
  "|": [24,24,24,24,24,24,24,24,24,24,24,24,24,24,24,24],
  "<": [0,0,6,14,28,56,112,112,56,28,14,6,0,0,0,0],
  ">": [0,0,96,112,56,28,14,14,28,56,112,96,0,0,0,0],
  "=": [0,0,0,0,255,255,0,0,255,255,0,0,0,0,0,0],
  "%": [227,231,230,238,12,28,24,56,48,112,103,231,199,199,0,0],
  "_": [0,0,0,0,0,0,0,0,0,0,0,0,0,0,255,255],
  ";": [0,0,0,24,24,0,0,0,0,0,24,24,56,48,48,48],
  "#": [0,60,60,60,255,255,60,60,255,255,60,60,60,0,0,0],
  "@": [60,126,231,195,195,255,255,255,255,222,192,224,126,62,0,0],
  "°": [56,108,108,56,0,0,0,0,0,0,0,0,0,0,0,0],
  "\"": [102,102,102,102,102,0,0,0,0,0,0,0,0,0,0,0],
  "⚠": [0,24,24,36,36,36,90,90,90,153,129,153,129,255,0,0],   // Warndreieck mit Rufzeichen (Feld 5 bei Ausfall)
  "■": [0,0,0,0,0,126,126,126,126,126,126,0,0,0,0,0],
};


// ===== LED-Wall (Punktmatrix) =====
// Dünne 5x7-Punkt-Schrift (Zeile 0-6, Zeile 7 Unterlänge) für Ziele und Text
const LW_THIN = {
  "0": [14,17,19,21,25,17,14,0],
  "1": [4,12,4,4,4,4,14,0],
  "2": [14,17,1,2,4,8,31,0],
  "3": [31,2,4,2,1,17,14,0],
  "4": [2,6,10,18,31,2,2,0],
  "5": [31,16,30,1,1,17,14,0],
  "6": [6,8,16,30,17,17,14,0],
  "7": [31,1,2,4,8,8,8,0],
  "8": [14,17,17,14,17,17,14,0],
  "9": [14,17,17,15,1,2,12,0],
  "A": [14,17,17,17,31,17,17,0],
  "B": [30,17,17,30,17,17,30,0],
  "C": [14,17,16,16,16,17,14,0],
  "D": [28,18,17,17,17,18,28,0],
  "E": [31,16,16,30,16,16,31,0],
  "F": [31,16,16,30,16,16,16,0],
  "G": [14,17,16,23,17,17,15,0],
  "H": [17,17,17,31,17,17,17,0],
  "I": [14,4,4,4,4,4,14,0],
  "J": [7,2,2,2,2,18,12,0],
  "K": [17,18,20,24,20,18,17,0],
  "L": [16,16,16,16,16,16,31,0],
  "M": [17,27,21,21,17,17,17,0],
  "N": [17,17,25,21,19,17,17,0],
  "O": [14,17,17,17,17,17,14,0],
  "P": [30,17,17,30,16,16,16,0],
  "Q": [14,17,17,17,21,18,13,0],
  "R": [30,17,17,30,20,18,17,0],
  "S": [15,16,16,14,1,1,30,0],
  "T": [31,4,4,4,4,4,4,0],
  "U": [17,17,17,17,17,17,14,0],
  "V": [17,17,17,17,17,10,4,0],
  "W": [17,17,17,21,21,21,10,0],
  "X": [17,17,10,4,10,17,17,0],
  "Y": [17,17,10,4,4,4,4,0],
  "Z": [31,1,2,4,8,16,31,0],
  "Ä": [10,0,14,17,31,17,17,0],
  "Ö": [10,0,14,17,17,17,14,0],
  "Ü": [10,0,17,17,17,17,14,0],
  "a": [0,0,14,1,15,17,15,0],
  "b": [16,16,22,25,17,17,30,0],
  "c": [0,0,14,16,16,17,14,0],
  "d": [1,1,13,19,17,17,15,0],
  "e": [0,0,14,17,31,16,14,0],
  "f": [6,9,8,28,8,8,8,0],
  "g": [0,0,15,17,17,15,1,14],
  "h": [16,16,22,25,17,17,17,0],
  "i": [4,0,12,4,4,4,14,0],
  "j": [2,0,6,2,2,2,18,12],
  "k": [16,16,18,20,24,20,18,0],
  "l": [12,4,4,4,4,4,14,0],
  "m": [0,0,26,21,21,21,21,0],
  "n": [0,0,22,25,17,17,17,0],
  "o": [0,0,14,17,17,17,14,0],
  "p": [0,0,30,17,17,30,16,16],
  "q": [0,0,15,17,17,15,1,1],
  "r": [0,0,22,25,16,16,16,0],
  "s": [0,0,15,16,14,1,30,0],
  "t": [8,8,28,8,8,9,6,0],
  "u": [0,0,17,17,17,19,13,0],
  "v": [0,0,17,17,17,10,4,0],
  "w": [0,0,17,17,21,21,10,0],
  "x": [0,0,17,10,4,10,17,0],
  "y": [0,0,17,17,17,15,1,14],
  "z": [0,0,31,2,4,8,31,0],
  "ä": [10,0,14,1,15,17,15,0],
  "ö": [10,0,14,17,17,17,14,0],
  "ü": [10,0,17,17,17,19,13,0],
  "ß": [12,18,18,20,18,17,22,0],
  ".": [0,0,0,0,0,12,12,0],
  ",": [0,0,0,0,0,12,4,8],
  "-": [0,0,0,31,0,0,0,0],
  "+": [0,4,4,31,4,4,0,0],
  "*": [0,4,21,14,21,4,0,0],
  "/": [1,2,2,4,8,8,16,0],
  ":": [0,12,12,0,12,12,0,0],
  "(": [2,4,8,8,8,4,2,0],
  ")": [8,4,2,2,2,4,8,0],
  "&": [12,18,20,8,21,18,13,0],
  "'": [4,4,8,0,0,0,0,0],
  "\"": [10,10,0,0,0,0,0,0],
  "!": [4,4,4,4,4,0,4,0],
  "?": [14,17,1,2,4,0,4,0],
  "|": [4,4,4,4,4,4,4,0],
  "<": [2,4,8,16,8,4,2,0],
  ">": [8,4,2,1,2,4,8,0],
  "=": [0,0,31,0,31,0,0,0],
  "%": [24,25,2,4,8,19,3,0],
  "■": [0,0,14,14,14,0,0,0],     // kleiner gefüllter Block (blinkt bei Abfahrt "jetzt")
};
// Fette Ziffern 6 x 7 Punkte (gleiche Höhe wie die dünne Schrift) für Liniennummer und Minuten
const LW_BOLD = {
  "0":[" #### ","##  ##","##  ##","##  ##","##  ##","##  ##"," #### "],
  "1":["  ##  "," ###  ","####  ","  ##  ","  ##  ","  ##  ","  ##  "],
  "2":[" #### ","##  ##","    ##","   ## ","  ##  "," ##   ","######"],
  "3":[" #### ","##  ##","    ##","  ### ","    ##","##  ##"," #### "],
  "4":["   ## ","  ### "," #### ","## ## ","######","   ## ","   ## "],
  "5":["######","##    ","##### ","    ##","    ##","##  ##"," #### "],
  "6":["  ### "," ##   ","##    ","##### ","##  ##","##  ##"," #### "],
  "7":["######","    ##","   ## ","  ##  ","  ##  ","  ##  ","  ##  "],
  "8":[" #### ","##  ##","##  ##"," #### ","##  ##","##  ##"," #### "],
  "9":[" #### ","##  ##","##  ##"," #####","    ##","   ## "," ###  "],
  "N":["##  ##","### ##","######","## ###","##  ##","##  ##","##  ##"],
};
const LW_ROW_H = 8;          // Punkte je Zeile (7 + Unterlänge)
const LW_GAP = 4;            // Punkte zwischen den Zeilen
const LW_COLS = 198;         // Punkte in der Breite
const LW_PAD = 2;            // Rand um die Zeilen (Punkte)
const LW_ASPECT = 1.25;      // Punkte etwas höher als breit -> höhere Schrift
const LW_LINE_R = 20;        // Liniennummer rechtsbündig bis Punkt 20
const LW_DEST_X = 29;        // Ziel ab Punkt 29
// Warndreieck mit Rufzeichen (7 x 8 Punkte) – steht vor dem Ziel, solange ein Hinweis läuft oder die Fahrt ausfällt
const LW_WARN = ["   #   ","  # #  ","  # #  "," # # # "," # # # ","#     #","#  #  #","#######"];
const LW_WARN_W = 9;         // Breite inkl. Abstand zum Text
// Kleine Schrift (3 x 5 Punkte) für die Abweichung vom Fahrplan "(+4)" – kleiner als die Abfahrtsminuten
const LW_TINY = {
  "0":["###","# #","# #","# #","###"], "1":[" # ","## "," # "," # ","###"], "2":["###","  #","###","#  ","###"],
  "3":["###","  #"," ##","  #","###"], "4":["# #","# #","###","  #","  #"], "5":["###","#  ","###","  #","###"],
  "6":["###","#  ","###","# #","###"], "7":["###","  #"," # "," # "," # "], "8":["###","# #","###","# #","###"],
  "9":["###","# #","###","  #","###"], "+":["   "," # ","###"," # ","   "], "-":["   ","   ","###","   ","   "],
  "(":[" #","# ","# ","# "," #"], ")":["# "," #"," #"," #","# "],
};
// Eigene LED-Schrift "Linz Dot 13" (für dieses Projekt gezeichnet) – 13 Punkte hoch, Striche 2 Punkte dick.
// Je Zeichen [Breite inkl. Abstand, 13 Zeilen als Bits, links = höchstes Bit]; ⚠ = Warndreieck mit Rufzeichen
/* Abweichung (+/- Minuten) für Linz Dot: 7x10, Einträge [Breite inkl. Abstand, 10 Zeilen als Bitmasken] */
const LW_DLY = {"0":[8,124,254,198,198,198,198,198,198,254,124],"1":[8,24,56,120,24,24,24,24,24,24,24],"2":[8,124,254,198,6,14,60,112,224,254,254],"3":[8,124,254,198,6,60,60,6,198,254,124],"4":[8,12,28,60,108,204,254,254,12,12,12],"5":[8,254,254,192,252,254,6,6,198,254,124],"6":[8,124,254,198,192,252,254,198,198,254,124],"7":[8,254,254,6,14,28,56,48,48,48,48],"8":[8,124,254,198,198,124,254,198,198,254,124],"9":[8,124,254,198,198,254,126,6,198,254,124],"+":[7,0,0,24,24,126,126,24,24,0,0],"-":[7,0,0,0,0,126,126,0,0,0,0]};

const LW_LD = {"A":[9,48,120,252,462,390,390,510,510,390,390,390,390,390],"B":[9,504,508,398,390,398,508,508,398,390,390,398,508,504],"C":[9,124,254,454,384,384,384,384,384,384,384,454,254,124],"D":[9,496,504,412,398,390,390,390,390,390,398,412,504,496],"E":[9,510,510,384,384,384,508,508,384,384,384,384,510,510],"F":[9,510,510,384,384,384,508,508,384,384,384,384,384,384],"G":[9,124,254,454,384,384,384,446,446,390,390,454,254,126],"H":[9,390,390,390,390,390,510,510,390,390,390,390,390,390],"I":[7,126,126,24,24,24,24,24,24,24,24,24,126,126],"J":[9,126,126,6,6,6,6,6,6,6,390,462,252,120],"K":[9,390,398,412,440,496,480,496,440,408,412,398,390,390],"L":[9,384,384,384,384,384,384,384,384,384,384,384,510,510],"M":[11,1542,1806,1950,2046,1782,1638,1542,1542,1542,1542,1542,1542,1542],"N":[9,390,454,454,486,486,502,446,414,414,398,398,390,390],"O":[9,120,252,462,390,390,390,390,390,390,390,462,252,120],"P":[9,504,508,398,390,390,398,508,504,384,384,384,384,384],"Q":[9,120,252,462,390,390,390,390,390,438,446,478,254,126],"R":[9,504,508,398,390,390,398,508,504,412,398,390,390,390],"S":[9,124,254,454,384,448,248,124,14,6,6,398,508,248],"T":[9,510,510,48,48,48,48,48,48,48,48,48,48,48],"U":[9,390,390,390,390,390,390,390,390,390,390,462,252,120],"V":[9,390,390,390,390,390,390,390,462,204,252,120,120,48],"W":[11,1542,1542,1542,1542,1542,1542,1542,1638,1782,2046,1950,1806,1542],"X":[9,390,390,462,204,252,120,48,120,252,204,462,390,390],"Y":[9,390,390,390,462,252,120,48,48,48,48,48,48,48],"Z":[9,510,510,14,12,28,56,48,112,224,192,448,510,510],"0":[9,120,252,462,390,390,390,390,390,390,390,462,252,120],"1":[7,24,56,120,120,24,24,24,24,24,24,24,126,126],"2":[9,120,252,462,390,6,14,28,56,112,224,448,510,510],"3":[9,252,510,390,6,6,126,124,14,6,6,390,510,252],"4":[9,12,28,28,60,124,236,204,460,510,510,12,12,12],"5":[9,510,510,384,384,384,504,508,14,6,6,398,508,248],"6":[9,124,252,448,384,384,504,508,398,390,390,462,252,120],"7":[9,510,510,6,14,28,24,56,112,96,96,96,96,96],"8":[9,120,252,462,390,462,252,252,462,390,390,462,252,120],"9":[9,120,252,462,390,390,454,254,126,6,6,14,252,248],"a":[9,0,0,0,0,252,254,6,126,510,454,398,510,254],"b":[9,384,384,384,384,504,508,398,390,390,390,398,508,504],"c":[9,0,0,0,0,126,254,448,384,384,384,448,254,126],"d":[9,6,6,6,6,126,254,454,390,390,390,454,254,126],"e":[9,0,0,0,0,120,252,462,390,510,510,448,252,124],"f":[8,30,62,112,96,252,252,96,96,96,96,96,96,96],"g":[9,0,0,0,0,126,510,454,390,510,254,6,510,508],"h":[9,384,384,384,384,504,508,462,390,390,390,390,390,390],"i":[4,6,6,0,0,14,14,6,6,6,6,6,6,6],"j":[7,6,6,0,0,14,14,6,6,6,6,6,126,124],"k":[9,384,384,384,384,390,398,444,504,480,496,440,414,398],"l":[7,112,112,48,48,48,48,48,48,48,48,48,62,30],"m":[11,0,0,0,0,2044,2046,1638,1638,1638,1638,1638,1638,1638],"n":[9,0,0,0,0,504,508,462,390,390,390,390,390,390],"o":[9,0,0,0,0,120,252,462,390,390,390,462,252,120],"p":[9,0,0,0,0,504,510,398,390,510,508,384,384,384],"q":[9,0,0,0,0,126,510,454,390,510,254,6,6,6],"r":[9,0,0,0,0,446,510,480,448,384,384,384,384,384],"s":[9,0,0,0,0,254,510,384,508,254,6,6,510,508],"t":[8,0,96,96,96,254,254,96,96,96,96,112,62,30],"u":[9,0,0,0,0,390,390,390,390,390,390,462,254,126],"v":[9,0,0,0,0,390,390,390,390,462,236,124,120,48],"w":[11,0,0,0,0,1542,1542,1542,1542,1638,2038,2046,1822,1542],"x":[9,0,0,0,0,390,390,462,252,120,252,462,390,390],"y":[9,0,0,0,0,390,390,390,390,510,254,6,510,508],"z":[9,0,0,0,0,510,510,14,28,120,240,448,510,510],"ß":[9,120,252,462,390,398,444,444,398,390,390,398,508,504],".":[3,0,0,0,0,0,0,0,0,0,0,0,6,6],":":[3,0,0,0,6,6,0,0,0,0,0,6,6,0],"!":[3,6,6,6,6,6,6,6,6,6,6,0,6,6],"-":[7,0,0,0,0,0,126,126,0,0,0,0,0,0],"+":[9,0,0,0,48,48,48,510,510,48,48,48,0,0],"*":[9,0,0,48,438,510,252,120,252,510,438,48,0,0],"/":[9,6,14,12,28,24,56,48,112,96,224,192,448,384],"(":[6,14,30,56,48,48,48,48,48,48,48,56,30,14],")":[6,56,60,14,6,6,6,6,6,6,6,14,60,56],"&":[10,224,496,432,432,496,480,480,1014,830,828,796,1022,502],"?":[9,120,252,462,390,14,28,56,48,48,48,0,48,48],"'":[3,6,6,6,6,0,0,0,0,0,0,0,0,0],"\"":[6,54,54,54,54,0,0,0,0,0,0,0,0,0],"=":[9,0,0,0,0,510,510,0,0,510,510,0,0,0],"<":[8,0,0,6,14,60,120,224,224,120,60,14,6,0],">":[8,0,0,192,224,120,60,14,14,60,120,224,192,0],"%":[10,902,910,908,28,56,48,112,96,224,448,398,910,782],"_":[9,0,0,0,0,0,0,0,0,0,0,0,510,510],";":[3,0,0,0,6,6,0,0,0,0,0,6,6,6],"#":[10,0,216,216,216,1022,1022,216,216,1022,1022,216,216,216],",":[3,0,0,0,0,0,0,0,0,0,6,6,2,4],"ä":[9,0,204,204,0,252,254,6,126,510,454,398,510,254],"ö":[9,0,204,204,0,120,252,462,390,390,390,462,252,120],"ü":[9,0,204,204,0,390,390,390,390,390,390,462,254,126],"Ä":[9,204,204,0,48,252,510,390,510,510,390,390,390,390],"Ö":[9,204,204,0,248,510,398,390,390,390,390,454,510,124],"Ü":[9,204,204,0,390,390,390,390,390,390,390,398,510,248],"°":[6,28,34,34,34,28,0,0,0,0,0,0,0,0],"⚠":[15,384,960,576,1632,1440,3504,2448,6552,4104,12684,8580,32766,32766]," ":[4,0,0,0,0,0,0,0,0,0,0,0,0,0]};

// Kurznamen nur für die Haltestellen-Anzeige (DFI) – die anderen Designs schreiben aus
const STELE_DEST_SHORT = [
  [/^Fernheizkraftwerk$/i, "Fernheizkraftw."],
  [/^Remise Kleinmünchen$/i, "Kleinmünchen"],
  [/^Trauner Kreuzung\s*P\s*(\+|&|und)\s*R$/i, "Trauner Kreuzung"],
  [/^Stieglbauernstraße$/i, "Stieglbauernstr."],
  [/^Wege?scheider\s*Stra(ß|ss)e$/i, "Wegscheider Str."],
  [/^Volksgarten\s*stra(ß|ss)e$/i, "Volksgartenstr."],
  [/^Sporthalle\s*Leonding$/i, "Sporth. Leonding"],
];
const steleShortDest = (t) => {
  const s = String(t || "").trim();
  for (const [re, short] of STELE_DEST_SHORT) if (re.test(s)) return short;
  return s;
};

/* --- FONT LOADER --- */
const loadGoogleFont = (fontName) => {
  if (!fontName || ['Skyfont', 'Arial','Verdana','Helvetica','sans-serif','serif','monospace'].includes(fontName)) return;
  const id = `font-comb-${fontName.replace(/\s+/g, '-').toLowerCase()}`;
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id; link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${fontName.replace(/\s+/g, '+')}:wght@400;600;700;800&display=swap`;
  document.head.appendChild(link);
};

/* --- DYNAMISCHER EDITOR --- */
class LinzMonitorIrmscherEditorV11 extends HTMLElement {
  setConfig(config) { this._config = config; this.render(); }
  set hass(hass) { this._hass = hass; if (!this._initialized) { this.render(); this._initialized = true; } }

  render() {
    if (!this._hass || !this._config) return;
    
    // NUR SENSOREN MIT "nachste_abfahrt" ODER "hybrid" IM NAMEN ERLAUBEN (damit die neuen Sensoren auch gefunden werden)
    const entities = Object.keys(this._hass.states).filter(k => k.includes('nachste_abfahrt') || k.includes('hybrid')).sort();
    
    const mode = this._config.layout || "maxi"; 

    // Dynamische Filter Analyse
    let dynamicFilterHtml = "";
    if (this._config.entity && this._hass.states[this._config.entity]) {
       const state = this._hass.states[this._config.entity];
       const deps = state.attributes.departureList || [];
       
       const lines = [...new Set(deps.filter(d => d.line).map(d => String(d.line).replace('*','')))].sort((a,b) => a.localeCompare(b, undefined, {numeric: true}));
       const dirs = [...new Set(deps.map(d => d.direction))].sort();

       const activeLines = (this._config.filter || "").split(',').map(s=>s.trim()).filter(Boolean);
       const activeDirs = (this._config.filter_direction || "").split(',').map(s=>s.trim()).filter(Boolean);

       dynamicFilterHtml = `
         <div class="filter-box">
           <h4>🚦 Intelligente Filter (Autom. erkannt)</h4>
           
           <div class="mb-15">
             <strong class="filter-title">Linienauswahl (Klicken zum Filtern):</strong>
             <div class="chip-container">
               ${lines.length > 0 ? lines.map(l => `
                 <label class="chip ${activeLines.includes(l) ? 'active-line' : ''}">
                   <input type="checkbox" class="dyn-filter-line" value="${l}" ${activeLines.includes(l) ? 'checked' : ''} style="display:none;">
                   Linie ${l}
                 </label>
               `).join('') : '<span class="empty-hint">Keine Linien in Echtzeit gefunden.</span>'}
             </div>
           </div>

           <div>
             <strong class="filter-title">Richtungsauswahl (Klicken zum Filtern):</strong>
             <div class="chip-container">
               ${dirs.length > 0 ? dirs.map(d => `
                 <label class="chip ${activeDirs.includes(d) ? 'active-dir' : ''}">
                   <input type="checkbox" class="dyn-filter-dir" value="${d}" ${activeDirs.includes(d) ? 'checked' : ''} style="display:none;">
                   ${d}
                 </label>
               `).join('') : '<span class="empty-hint">Keine Richtungen in Echtzeit gefunden.</span>'}
             </div>
             <div class="hint-text">*Wenn nichts markiert ist, werden alle angezeigt.</div>
           </div>
         </div>
       `;
    }

    let specificHtml = "";
    if (mode === "maxi") {
      specificHtml = `
        <div class="grid-2">
          <label class="toggle-box"><input id="show_info" class="std-input" type="checkbox" ${this._config.show_info !== false ? 'checked' : ''}><span>Info-Zeile anzeigen</span></label>
          <label class="toggle-box"><input id="badge_round" class="std-input" type="checkbox" ${this._config.badge_round !== false ? 'checked' : ''}><span>Badges rund</span></label>
        </div>
        <div class="form-row"><label>Schriftart (Tippe 'Skyfont' für deine Eigene)</label><input id="font_family" class="std-input" type="text" value="${this._config.font_family || ''}" placeholder="Standard: Exo 2"></div>
      `;
    } else if (mode === "midi") {
       specificHtml = `
        <div class="grid-2">
          <div><label>Zeilenhöhe</label><input id="row_height" class="std-input" type="number" value="${this._config.row_height || 38}"></div>
          <div><label>Schrift Zeit</label><input id="font_size" class="std-input" type="number" value="${this._config.font_size || 20}"></div>
        </div>
        <div class="form-row"><label>Schrift Ziel</label><input id="dest_size" class="std-input" type="number" value="${this._config.dest_size || 20}"></div>
        <div class="form-row"><label>Schriftart (Tippe 'Skyfont' für deine Eigene)</label><input id="font_family" class="std-input" type="text" value="${this._config.font_family || ''}" placeholder="Standard: Exo 2"></div>
       `;
    } else if (mode === "mini") {
       specificHtml = `
        <div class="grid-2 toggle-box-dark">
           <div><label>Badge Größe (px)</label><input id="badge_size" class="std-input" type="number" value="${this._config.badge_size || 24}"></div>
           <div style="display:flex; align-items:flex-end;"><label class="toggle-box" style="border:none; padding:0; background:transparent;"><input id="badge_round" class="std-input" type="checkbox" ${this._config.badge_round !== false ? 'checked' : ''}><span>Kreis / Rund</span></label></div>
        </div>
        <div class="grid-2">
          <div><label>Zeilenhöhe</label><input id="row_height" class="std-input" type="number" value="${this._config.row_height || 32}"></div>
          <div><label>Schrift Zeit</label><input id="font_size" class="std-input" type="number" value="${this._config.font_size || 14}"></div>
        </div>
        <div class="form-row"><label>Schrift Ziel</label><input id="dest_size" class="std-input" type="number" value="${this._config.dest_size || 14}"></div>
        <div class="form-row"><label>Schriftart</label><input id="font_family" class="std-input" type="text" value="${this._config.font_family || ''}" placeholder="Standard: Exo 2"></div>
       `;
    } else if (mode === "led") {
       const classic = this._config.led_style === "classic";
       const col = (id, label, def) => `<div><label>${label}</label><input id="${id}" class="std-input" type="color" value="${this._config[id] || def}" style="width:100%;height:36px;padding:2px;"></div>`;
       specificHtml = `
        <div class="form-row">
          <label>🖥️ Darstellung</label>
          <select id="led_style" class="std-input">
            <option value="" ${!classic ? 'selected' : ''}>Punktmatrix (Anzeigetafel)</option>
            <option value="classic" ${classic ? 'selected' : ''}>Klassisch (bisherige LED-Wall)</option>
          </select>
        </div>
        ${classic ? `
        <div class="form-row">
           <label>💡 LED Farbe (Hexadezimal)</label>
           <input id="led_color" class="std-input" type="text" value="${this._config.led_color || '#FF9900'}" placeholder="Standard: #FF9900 (Orange)">
        </div>` : `
        <div class="grid-2">
          ${col("led_color", "💡 LED-Schrift (Ziel)", "#ff9900")}
          ${col("led_num_color", "🔢 Linie &amp; Abfahrt", "#ffffff")}
        </div>
        <div class="form-row">
          <label>🔠 Schrift der Tafel</label>
          <select id="led_font" class="std-input">
            <option value="" ${!["linzdot", "lightdot"].includes(this._config.led_font) ? 'selected' : ''}>Punktmatrix fein (5×7)</option>
            <option value="linzdot" ${["linzdot", "lightdot"].includes(this._config.led_font) ? 'selected' : ''}>Linz Dot kräftig, runde Punkte (13 Punkte hoch)</option>
          </select>
        </div>
        <div class="grid-2">
          ${col("led_bar_color", "▬ Leisten oben/unten", "#3a3a3a")}
          ${col("led_bg_color", "⬛ Hintergrund", "#000000")}
        </div>
        <div class="grid-2">
          ${col("led_text_color", "🔤 Name &amp; Spaltenköpfe", "#e8e8e8")}
          <div>
            <label>🚏 Bei Abfahrt jetzt</label>
            <select id="led_now" class="std-input">
              <option value="" ${this._config.led_now !== 'stars' ? 'selected' : ''}>„sofort“</option>
              <option value="stars" ${this._config.led_now === 'stars' ? 'selected' : ''}>Zwei blinkende Sterne</option>
            </select>
          </div>
        </div>
        <div class="grid-2">
          <label class="toggle-box"><input id="led_clock" class="std-input" type="checkbox" ${this._config.led_clock !== false ? 'checked' : ''}><span>LED-Fenster oben rechts</span></label>
          <div>
            <label>🕒 Im LED-Fenster</label>
            <select id="led_clock_mode" class="std-input">
              <option value="" ${this._config.led_clock_mode !== 'time' ? 'selected' : ''}>Uhrzeit, Datum &amp; Temperatur im Wechsel</option>
              <option value="time" ${this._config.led_clock_mode === 'time' ? 'selected' : ''}>Nur Uhrzeit</option>
            </select>
          </div>
        </div>
        <div class="hint-text">„Anzahl der Zeilen“ oben bestimmt, wie viele Abfahrten die Tafel zeigt.</div>`}
       `;
    } else if (mode === "stele") {
       // Temperatur-Quellen: Wetter-Entitäten und Temperatursensoren
       const tempEntities = Object.keys((this._hass && this._hass.states) || {})
         .filter(id => {
           const st = this._hass.states[id], a = (st && st.attributes) || {};
           return id.startsWith("weather.") || (id.startsWith("sensor.") && (a.device_class === "temperature" || /°[CF]/.test(a.unit_of_measurement || "")));
         })
         .map(id => ({ id, name: (this._hass.states[id].attributes.friendly_name || id) + " (" + id + ")" }))
         .sort((a, b) => a.name.localeCompare(b.name, "de"));
       specificHtml = `
        <div class="grid-2">
          <div>
            <label>💡 LED Farbe</label>
            <input id="stele_led_color" class="std-input" type="text" value="${this._config.stele_led_color || '#4dff5e'}" placeholder="Standard: #4dff5e (Grün)">
          </div>
          <label class="toggle-box"><input id="stele_clock" class="std-input" type="checkbox" ${this._config.stele_clock !== false && this._config.stele_info_row !== true ? 'checked' : ''}><span>Uhrzeit unten anzeigen</span></label>
        </div>
        <div class="grid-2">
          <label class="toggle-box"><input id="stele_compact" class="std-input" type="checkbox" ${this._config.stele_compact === true ? 'checked' : ''}><span>Kompakt (Badge): nur LED-Zeilen</span></label>
          <label class="toggle-box"><input id="stele_labels" class="std-input" type="checkbox" ${this._config.stele_labels !== false ? 'checked' : ''}><span>Spaltenköpfe (Linie / Ziel / Abfahrt)</span></label>
        </div>
        <div class="grid-2">
          <label class="toggle-box"><input id="stele_info_row" class="std-input" type="checkbox" ${this._config.stele_info_row === true ? 'checked' : ''}><span>Letzte Zeile: Datum, Uhrzeit &amp; Temperatur</span></label>
          <div>
            <label>🌡️ Temperatur aus</label>
            <select id="stele_temp_entity" class="std-input">
              <option value="" ${!this._config.stele_temp_entity ? 'selected' : ''}>Haltestelle – Wetter am Ort (automatisch)</option>
              <option value="none" ${this._config.stele_temp_entity === 'none' ? 'selected' : ''}>– keine Temperatur –</option>
              ${tempEntities.map(e => `<option value="${e.id}" ${this._config.stele_temp_entity === e.id ? 'selected' : ''}>${e.name}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-row">
          <label>🔁 Linien mehrfach anzeigen?</label>
          <select id="stele_once" class="std-input">
            <option value="" ${!this._config.stele_once ? 'selected' : ''}>Alle Abfahrten der Reihe nach</option>
            <option value="fill" ${this._config.stele_once === 'fill' ? 'selected' : ''}>Jede Linie zuerst einmal (freie Zeilen auffüllen)</option>
            <option value="only" ${this._config.stele_once === 'only' ? 'selected' : ''}>Jede Linie nur einmal</option>
          </select>
          <div class="hint-text">Damit Linien mit dichtem Takt (z.B. Bim alle 3 Min.) seltene Linien nicht verdrängen. Fährt eine Linie hier in beide Richtungen ab, zählt jede Richtung extra.</div>
        </div>
        <div class="form-row">
          <label>🔤 Linien-Zeile (leer = automatisch aus den Abfahrten)</label>
          <input id="stele_lines" class="std-input" type="text" value="${this._config.stele_lines || ''}" placeholder="z.B. 27,41,43">
        </div>
        <div class="form-row">
          <label>🖼️ Eigenes Bild unten rechts (URL, leer = Hinweis „Datenquelle: linzag.at“)</label>
          <input id="stele_footer_image" class="std-input" type="text" value="${this._config.stele_footer_image || ''}" placeholder="https://… oder /local/…">
        </div>
        <div class="hint-text">Tipp: „Anzahl der Zeilen“ auf 3 oder 4 stellen – wie an der echten Haltestelle. Jede Zeile hat 24 Felder: Linie (1-3), Zusatz (4), Ziel/Info (6-21), Minuten (22-24, max. 99).</div>
       `;
    }

    this.innerHTML = `
      <style>
        .irmscher-editor { padding: 15px; background: #1e1e1e; color: #e1e1e1; border-radius: 8px; font-family: sans-serif; border: 1px solid #333; box-sizing: border-box; width: 100%; color-scheme: dark; }
        .irmscher-editor * { box-sizing: border-box; }
        .irmscher-editor h3 { margin: 0 0 15px 0; color: #fff; border-bottom: 1px solid #444; padding-bottom: 8px; }
        .irmscher-editor h4 { margin: 20px 0 10px 0; color: #aaa; border-bottom: 1px solid #333; padding-bottom: 4px; }
        .form-row { margin-bottom: 15px; width: 100%; }
        .form-row label { display: block; font-weight: bold; margin-bottom: 2px; }
        /* FIX FÜR WEISSE DROPDOWNS & LAYOUT */
        .std-input { width: 100%; padding: 8px; background-color: #333 !important; color: #fff !important; border: 1px solid #555; border-radius: 4px; outline: none; transition: border-color 0.3s; appearance: auto; box-sizing: border-box; margin-top: 4px; }
        .std-input option { background-color: #222 !important; color: #fff !important; }
        .std-input:focus { border-color: #FF9900; }
        .grid-2 { display: grid; grid-template-columns: 1fr; gap: 12px; margin-bottom: 15px; }
        @media (min-width: 400px) { .grid-2 { grid-template-columns: 1fr 1fr; } }
        
        .filter-box { margin-top: 15px; background: #222; padding: 15px; border-radius: 6px; border: 1px solid #444; }
        .filter-box h4 { margin: 0 0 10px 0; color: #FF9900; border: none; padding: 0; }
        .filter-title { display: block; margin-bottom: 5px; color: #bbb; }
        .chip-container { display: flex; flex-wrap: wrap; gap: 8px; }
        .chip { background: #444; color: white; padding: 6px 12px; border-radius: 4px; cursor: pointer; font-weight: bold; transition: 0.2s; user-select: none; }
        .chip:hover { background: #555; }
        .active-line { background: #4caf50 !important; }
        .active-dir { background: #2196f3 !important; }
        .empty-hint { color: #777; font-style: italic; }
        .hint-text { width: 100%; font-size: 12px; color: #aaa; margin-top: 8px; }
        
        .toggle-box { display: flex; align-items: center; gap: 8px; background: #333; border: 1px solid #555; padding: 10px; border-radius: 6px; cursor: pointer; }
        .toggle-box input { transform: scale(1.2); margin: 0; }
        .toggle-box span { font-weight: 700; }
        .toggle-box-dark { background: #333; padding: 8px; border-radius: 4px; }
        .mb-15 { margin-bottom: 15px; }
      </style>

      <div class="irmscher-editor">
         <h3>⚙️ LinzAG Monitor (Irmscher)</h3>
         
         <div class="form-row">
           <label>📌 Haltestelle (Sensor auswählen)</label>
           <select id="entity" class="std-input">
             <option value="">Wählen...</option>
             ${entities.map(e => `<option value="${e}" ${this._config.entity === e ? 'selected' : ''}>${e}</option>`).join('')}
           </select>
         </div>

         <div class="grid-2">
           <div>
              <label>🎨 Layout</label>
              <select id="layout" class="std-input">
                <option value="maxi" ${mode === 'maxi' ? 'selected' : ''}>Maxi (Classic)</option>
                <option value="midi" ${mode === 'midi' ? 'selected' : ''}>Midi (Compact)</option>
                <option value="mini" ${mode === 'mini' ? 'selected' : ''}>Mini (Minimal)</option>
                <option value="led" ${mode === 'led' ? 'selected' : ''}>LED Wall (Matrix)</option>
                <option value="stele" ${mode === 'stele' ? 'selected' : ''}>Haltestellen-Säule</option>
              </select>
           </div>
           <div>
              <label>🏷️ Eigener Name (Titel)</label>
              <input id="stop_name_override" class="std-input" type="text" value="${this._config.stop_name_override || ''}" placeholder="Wird statt Originalname angezeigt">
           </div>
         </div>

         ${dynamicFilterHtml}

         <input type="hidden" id="filter" class="std-input" value="${this._config.filter || ''}">
         <input type="hidden" id="filter_direction" class="std-input" value="${this._config.filter_direction || ''}">

         <div class="grid-2" style="margin-top: 20px;">
           <div>
             <label>Anzahl der Zeilen</label>
             <input id="anzahl" class="std-input" type="number" value="${this._config.anzahl || (mode === "stele" ? 4 : 7)}">
           </div>
           <div>
             <label>Sortierung</label>
             <select id="sortierung" class="std-input">
               <option value="echtzeit" ${this._config.sortierung === "echtzeit" ? 'selected' : ''}>Nach Echtzeit (inkl. Verspätung)</option>
               <option value="plan" ${this._config.sortierung === "plan" ? 'selected' : ''}>Nach Fahrplan</option>
             </select>
           </div>
         </div>

         <div class="grid-2" style="margin-top: 15px;">
           <div>
             <label>⏱️ Zeitanzeige</label>
             <select id="time_format" class="std-input">
               <option value="countdown" ${this._config.time_format !== "absolute" ? 'selected' : ''}>In Minuten (Standard)</option>
               <option value="absolute" ${this._config.time_format === "absolute" ? 'selected' : ''}>Uhrzeit (z.B. 14:30)</option>
             </select>
           </div>
           ${mode !== "stele" ? (() => { const sd = this._config.show_delay; const v = (sd === false || sd === "none") ? "none" : (sd === "late" ? "late" : ""); return `
           <div>
             <label>🕑 Abweichung vom Fahrplan</label>
             <select id="show_delay" class="std-input">
               <option value="" ${v === "" ? 'selected' : ''}>Verspätung (+4) &amp; Verfrühung (−2)</option>
               <option value="late" ${v === "late" ? 'selected' : ''}>Nur Verspätungen (+4)</option>
               <option value="none" ${v === "none" ? 'selected' : ''}>Nicht anzeigen</option>
             </select>
           </div>`; })() : ``}
         </div>

         <h4>🛠️ Design Einstellungen (${mode.toUpperCase()})</h4>
         ${specificHtml}
      </div>
    `;

    // Event Listener für Standard-Inputs
    this.querySelectorAll(".std-input").forEach(el => el.addEventListener("change", (ev) => this._update(ev)));
    
    // Event Listener für Dynamische Filter (Linien)
    this.querySelectorAll('.dyn-filter-line').forEach(cb => {
      cb.addEventListener('change', () => {
        const checked = Array.from(this.querySelectorAll('.dyn-filter-line:checked')).map(el => el.value);
        this._updateDirect('filter', checked.join(', '));
      });
    });

    // Event Listener für Dynamische Filter (Richtungen)
    this.querySelectorAll('.dyn-filter-dir').forEach(cb => {
      cb.addEventListener('change', () => {
        const checked = Array.from(this.querySelectorAll('.dyn-filter-dir:checked')).map(el => el.value);
        this._updateDirect('filter_direction', checked.join(', '));
      });
    });
  }

  _update(ev) {
    const t = ev.target;
    let value = (t.type === "checkbox") ? t.checked : (t.type === "number" ? Number(t.value) : t.value);
    const config = { ...this._config, [t.id]: value };
    // Säule: kleine Uhrzeit unten und Info-Zeile (Datum, Uhrzeit, Temperatur) schließen sich aus
    if (t.id === "stele_info_row" && value) config.stele_clock = false;
    if (t.id === "stele_clock" && value) config.stele_info_row = false;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
  }

  _updateDirect(key, value) {
    const config = { ...this._config, [key]: value };
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
  }
}

// Registry für den Editor
if (!customElements.get("linz-monitor-combined-editor-v11")) {
  customElements.define("linz-monitor-combined-editor-v11", LinzMonitorIrmscherEditorV11);
}


/* --- MAIN CARD --- */
class LinzMonitorCombined extends HTMLElement {
  static getConfigElement() { return document.createElement("linz-monitor-combined-editor-v11"); }
  static getStubConfig() { return { entity: "", layout: "led", anzahl: 7 }; }

  constructor() { 
    super(); 
    this._gone_mem = new Map(); 
    this._clockTimer = null; 
    this._animTimers = new Map(); 
  }

  connectedCallback() {
    if (this._clockTimer) clearInterval(this._clockTimer);
    this._clockTimer = setInterval(() => { this._updateClockDisplay(); this._refreshTick(); }, 1000);
    // Nach dem Wechsel der Dashboard-Ansicht wird die Karte wieder eingehängt, ohne dass neue Daten kommen:
    // Takt der LED-Wall und des LED-Fensters hier wieder starten (sonst bleibt das Fenster leer).
    if (this._currentLayout === "ledm" && this._lwRows) {
      this._lwDrawn = null; this._lwClockDrawn = null;
      if (!this._lwTimer) this._lwTimer = setInterval(() => this._lwTick(), 120);
      if (this._lwRO && this.querySelector("#lw-board")) this._lwRO.observe(this.querySelector("#lw-board"));
      this._lwClockLoop();
      this._lwTick();
    }
  }
  
  disconnectedCallback() {
    if (this._clockTimer) clearInterval(this._clockTimer);
    if (this._steleRO) { this._steleRO.disconnect(); this._steleRO = null; }
    if (this._steleTimer) { clearInterval(this._steleTimer); this._steleTimer = null; }
    if (this._lwTimer) { clearInterval(this._lwTimer); this._lwTimer = null; }
    if (this._lwClockTimer) { clearTimeout(this._lwClockTimer); this._lwClockTimer = null; }
    if (this._lwRO) { this._lwRO.disconnect(); this._lwRO = null; }
    this._animTimers.forEach(t => clearTimeout(t));
    this._animTimers.clear();
  }

  setConfig(config) {
    this._config = { 
      layout: "maxi",
      anzahl: config.layout === "stele" ? 4 : 7, 
      sortierung: "echtzeit", 
      time_format: "countdown",
      filter: "", 
      filter_direction: "",
      stop_name_override: "",
      font_family: "",
      led_color: "#FF9900", // Standard jetzt ORANGE (#FF9900)
      show_info: true, 
      badge_round: true,
      row_height: config.layout === "mini" ? 32 : 38,
      font_size: config.layout === "mini" ? 14 : 20,
      dest_size: config.layout === "mini" ? 14 : 20,
      badge_size: 24,
      ...config 
    };
    // Layout bei jeder Konfig-Änderung neu aufbauen, sonst bleiben CSS-Werte
    // (Zeilenhöhe, Schriftgröße, LED-Farbe, Schriftart) bis zum Neuladen alt.
    this._currentLayout = null;
    
    // FONT FIX: Lädt Exo 2 als Standard, wenn das Feld leer gelassen wurde!
    if (this._config.layout === 'led') {
       if (this._config.led_style === "classic") loadGoogleFont("DotGothic16");
    } else if (this._config.layout === 'stele') {
       // LED-Zeilen werden selbst gezeichnet – keine zusätzliche Schrift nötig
    } else {
       loadGoogleFont(this._config.font_family || "Exo 2");
    }
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config.entity || !hass.states[this._config.entity]) {
      if (!this.querySelector("ha-card")) {
        this.innerHTML = `<ha-card style="padding:20px;color:white;background:var(--ha-card-background,var(--card-background-color,#1c1c1c));">Bitte Haltestelle auswählen.</ha-card>`;
      }
      return;
    }

    const state = hass.states[this._config.entity];
    // Home Assistant meldet jede Zustandsänderung im ganzen Haus. Hat sich weder die Haltestelle
    // noch die gewählte Temperatur-Entität noch die Einstellung geändert, gibt es nichts zu tun.
    const extra = this._config.stele_temp_entity ? hass.states[this._config.stele_temp_entity] : null;
    if (this._lastStateObj === state && this._lastExtraObj === extra && this._lastCfgObj === this._config && this.querySelector("ha-card")) return;
    this._lastStateObj = state; this._lastExtraObj = extra; this._lastCfgObj = this._config;
    const nowTs = Date.now();
    let departures = [...(state.attributes.departureList || [])];

    // 1. FILTER
    const matchesLine = (line) => {
      if (!this._config.filter) return true;
      const filters = this._config.filter.split(',').map(f => f.trim().toLowerCase()).filter(Boolean);
      if (filters.length === 0) return true;
      const l = (line || "").toLowerCase();
      return filters.includes(l) || filters.includes(l.replace('*', ''));
    };

    const matchesDirection = (dir) => {
      if (!this._config.filter_direction) return true;
      const filters = this._config.filter_direction.split(',').map(f => f.trim().toLowerCase()).filter(Boolean);
      if (filters.length === 0) return true;
      const d = (dir || "").toLowerCase();
      return filters.some(f => d.includes(f));
    };

    departures = departures.filter(d => d && d.line && d.scheduled).filter(d => matchesLine(d.line) && matchesDirection(d.direction));

    // 2. MEMORY
    const currentKeys = new Set(departures.map(d => `${d.line}-${d.scheduled}-${d.direction}`));
    if (this._lastRaw) {
      this._lastRaw.forEach(old => {
        const key = `${old.line}-${old.scheduled}-${old.direction}`;
        if (matchesLine(old.line) && matchesDirection(old.direction) && !currentKeys.has(key) && old.countdown <= 1 && old.countdown >= 0 && !this._gone_mem.has(key)) {
          this._gone_mem.set(key, { ...old, goneAt: nowTs });
        }
      });
    }
    this._lastRaw = departures;
    for (const [key, val] of this._gone_mem) { if (nowTs - val.goneAt > 10000) this._gone_mem.delete(key); }
    const combined = [...departures];
    this._gone_mem.forEach(val => combined.push({ ...val, isGone: true }));

    // 3. SORTIERUNG
    const getSortTime = (d) => {
      const [h, m] = d.scheduled.split(':').map(Number);
      const now = new Date();
      const nowMins = now.getHours() * 60 + now.getMinutes();
      let schedMins = h * 60 + m;
      if (schedMins < (nowMins - 180)) schedMins += 1440;
      if (this._config.sortierung !== "plan" && typeof d.countdown === 'number') {
         return nowMins + d.countdown;
      }
      return schedMins;
    };
    combined.sort((a, b) => getSortTime(a) - getSortTime(b));

    // ROUTING
    const layout = this._config.layout || "maxi";
    if (layout === "mini") {
        this._renderMini(state, combined);
    } else if (layout === "midi") {
        this._renderMidi(state, combined);
    } else if (layout === "led") {
        if (this._config.led_style === "classic") this._renderLed(state, combined);
        else this._renderLedMatrix(state, combined);
    } else if (layout === "stele") {
        this._renderStele(state, combined);
    } else {
        this._renderMaxi(state, combined);
    }
  }

  /* Einmal pro Sekunde neu berechnen, auch ohne neue Daten: Countdown, Wechsel Ziel/Hinweis (Mini, Midi)
     und erneutes Messen der Ziele (z. B. wenn die Schrift erst nach dem ersten Aufbau geladen wurde).
     Seit Meldungen ohne Änderung übersprungen werden, kam dieser Takt sonst nicht mehr zustande. */
  _refreshTick() {
    if (!this._hass || !this._config || !this._config.entity || document.hidden || !this.isConnected) return;
    if (!this._currentLayout || this._currentLayout === "ledm") return;   // LED-Wall hat eigene Takte
    this._lastStateObj = null;
    this.hass = this._hass;
  }

  _updateClockDisplay() {
    const clock = this.querySelector("#clock");
    if (!clock) return;
    const now = new Date();
    const timeStr = now.toLocaleTimeString('de-DE', {hour:'2-digit', minute:'2-digit'});
    if(clock.innerText !== timeStr) clock.innerText = timeStr;
  }

  _startAnimationLoop(row, infoTextWidth) {
    const rowId = row.dataset.rowId;
    if (this._animTimers.has(rowId)) return; 

    const run = () => {
       const containerWidth = row.querySelector(".col-dest").offsetWidth || 300;
       const distance = containerWidth + infoTextWidth;
       const speed = 50; 
       const durationSec = distance / speed;
       
       row.classList.add("mode-ticker");
       const ticker = row.querySelector(".info-ticker");
       ticker.style.transition = 'none'; 
       ticker.style.transform = `translateX(${containerWidth}px)`; 
       
       void ticker.offsetWidth; 

       ticker.style.transition = `transform ${durationSec}s linear`;
       ticker.style.transform = `translateX(-${infoTextWidth}px)`;

       const t1 = setTimeout(() => {
          row.classList.remove("mode-ticker");
          const t2 = setTimeout(() => {
              this._animTimers.delete(rowId);
              run(); 
          }, 10000); 
          
          this._animTimers.set(rowId, t2);
       }, durationSec * 1000);
       
       this._animTimers.set(rowId, t1);
    };
    run();
  }

  // --- DIE KORRIGIERTE _getRouteName FUNKTION ---
  /* Abweichung vom Fahrplan: Verspätung rot "(+4)", Verfrühung blau "(−2)". Ausschaltbar mit show_delay: false. */
  /* Welche Abweichung soll angezeigt werden? show_delay: "" / true = Verspätung und Verfrühung,
     "late" = nur Verspätungen, "none" / false = keine. Liefert die Minuten oder 0. */
  _delayValue(d) {
    const m = this._config.show_delay;
    if (m === false || m === "none" || d.isGone) return 0;
    const v = Math.round(Number(d.delay) || 0);
    if (m === "late" && v < 0) return 0;
    return v;
  }

  _delayTag(d, cls, wrap = true) {
    const v = this._delayValue(d);
    if (!v) return "";
    const txt = v > 0 ? `+${v}` : `−${Math.abs(v)}`;
    const color = v > 0 ? "#ff5252" : "#4da3ff";
    return `<span class="${cls}" style="color:${color}">${wrap ? `(${txt})` : txt}</span>`;
  }

  /* Zusatzhinweis einer ausgefallenen Fahrt (ohne reine "fällt aus"-Meldungen), sonst "" */
  _cancelInfo(d) {
    const t = String(d.infos || "").replace(/Niederflurfahrzeug/gi, "").replace(/\s+/g, " ").replace(/^[\s+]+|[\s+]+$/g, "");
    return (t.length > 2 && !/^(fahrt\s*)?(fällt aus|entfällt)[!.\s]*$/i.test(t)) ? t : "";
  }

  _getRouteName(d) {
      const cleanL = String(d.line || "").replace("*", "");
      // Bereinigt unsichtbare Leerzeichen und gleicht alles in Kleinbuchstaben ab
      const dest = (d.direction || "").trim().toLowerCase();
      
      const isStandard = (STANDARD_ROUTES[cleanL] || []).some(s => s.trim().toLowerCase() === dest);
      
      if (!isStandard && STANDARD_ROUTES[cleanL]) {
        if (cleanL === "3" && (dest.includes("neue welt") || dest.includes("ferihumerstraße") || dest.includes("remise kleinmünchen"))) {
          return cleanL + "a";
        } else if (cleanL === "33" && dest.includes("rudolfstraße")) {
          return "33a"; 
        } else if (cleanL === "11" && dest.includes("stadtfriedhof")) {
          return "11s";
        } else {
          return cleanL + "*";
        }
      }
      return d.line;
  }

  /* ==================================================================================
     RENDER: LED WALL
     ================================================================================== */
  _renderLed(state, departures) {
    const LED_C = this._config.led_color || "#FF9900";
    const LED_DIM = LED_C + "44"; 

    if (!this.querySelector("ha-card") || this._currentLayout !== 'led') {
      this._currentLayout = 'led';
      this.innerHTML = `
        <style>
          @font-face { font-family: 'Skyfont'; src: url('/local/Skyfont-NonCommercial.otf') format('opentype'); }
          ha-card {
            background: #000000;
            border: 6px solid #222;
            border-radius: 4px !important;
            padding: 10px !important;
            color: ${LED_C} !important;
            font-family: 'DotGothic16', sans-serif !important;
            box-shadow: 0 0 15px rgba(0,0,0,1);
            display: flex; flex-direction: column;
            overflow: hidden !important;
            letter-spacing: 0px; 
            text-shadow: 0 0 5px ${LED_C}66;
            height: 100%; width: 100%; box-sizing: border-box;
          }
          .header-row {
            display: flex; justify-content: space-between; align-items: center;
            border-bottom: 2px solid ${LED_DIM};
            padding-bottom: 6px; margin-bottom: 6px;
            height: 40px; flex-shrink: 0;
          }
          .h-symbol {
            height: 34px; width: 34px;
            background: #afca0b; border-radius: 50%;
            display: flex; align-items: center; justify-content: center;
            font-family: sans-serif; font-weight: 900;
            color: #005a31; font-size: 22px;
            border: 2px solid #005a31; flex-shrink: 0;
            box-shadow: 0 0 5px rgba(255,255,255,0.2);
          }
          .h-symbol::after { content: "H"; }
          .stop-name { flex: 1; text-align: left; margin-left: 15px; font-size: 24px; font-weight: bold; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: ${LED_C}; }
          .clock { font-size: 24px; font-weight: bold; letter-spacing: 1px; display: flex; align-items: center; }

          .matrix-table { width: 100%; display: flex; flex-direction: column; gap: 4px; flex: 1; min-height: 0; }
          .matrix-row {
            display: grid; 
            grid-template-columns: 50px 1fr 85px; 
            align-items: center;
            font-size: 28px; 
            line-height: 1.1;
            border-bottom: 1px solid #111; 
            padding: 2px 0; height: 38px;
          }
          .col-line { text-align: left; font-weight: bold; padding-left: 2px; }
          
          .col-dest { 
            display: grid; grid-template-columns: 1fr; grid-template-rows: 1fr;
            overflow: hidden; padding-right: 5px; height: 100%; align-items: center; position: relative;
          }
          .dest-static, .info-ticker { grid-column: 1; grid-row: 1; white-space: nowrap; }
          .dest-static { color: #ffffff; text-shadow: 0 0 3px rgba(255,255,255,0.4); opacity: 1; visibility: visible; width: 100%; overflow: hidden; transition: opacity 0.2s, visibility 0.2s; }
          .dest-inner { display: inline-block; transition: transform 0.1s; }
          .ping-pong-scroll { animation: scroll-pingpong 6s linear infinite alternate; --scroll-dist: -50px; }
          .info-ticker { color: ${LED_C}; opacity: 0; visibility: hidden; position: absolute; left: 0; transition: opacity 0.2s, visibility 0.2s; }

          .matrix-row.mode-ticker .dest-static { opacity: 0 !important; visibility: hidden !important; }
          .matrix-row.mode-ticker .info-ticker { opacity: 1 !important; visibility: visible !important; }

          .matrix-row.is-cancelled { color: #ff4444 !important; }
          .matrix-row.is-cancelled .dest-static { color: #ff4444 !important; }
          .matrix-row.is-cancelled .col-line { color: #ff4444 !important; }

          @keyframes scroll-pingpong { 0%, 20% { transform: translateX(0); } 80%, 100% { transform: translateX(var(--scroll-dist)); } }

          .col-min { text-align: right; font-weight: bold; white-space: nowrap; display: flex; justify-content: flex-end; align-items: baseline;}
          .min-small { font-size: 22px; margin-left: 2px; vertical-align: top; }
          .delay-info { font-size: 18px; margin-right: 6px; font-weight: normal; color: ${LED_C}; opacity: 0.8; }
          .is-gone { opacity: 0.5; }
          .is-gone .col-min { text-decoration: line-through; }
          .blink { animation: blinker 1s steps(1) infinite; }
          @keyframes blinker { 50% { opacity: 0; } }
          
          @media (max-width: 450px) {
            .matrix-row { font-size: 22px; grid-template-columns: 40px 1fr 65px; }
            .stop-name { font-size: 18px; }
            .clock { font-size: 18px; }
            .h-symbol { height: 28px; width: 28px; font-size: 18px; }
          }
        </style>
        <ha-card>
          <div class="header-row">
             <div class="h-symbol"></div>
             <div class="stop-name" id="led-title"></div>
             <div class="clock" id="clock">00:00</div>
          </div>
          <div class="matrix-table" id="board"></div>
        </ha-card>
      `;
    }

    const board = this.querySelector("#board");
    this._updateClockDisplay();

    // *** BUGFIX FÜR DEN DATEI-EDITOR IN HOME ASSISTANT ***
    const filterRegex = /^(Linz\/Donau|Leonding|Linz)[,\s]+/i;
    const defaultName = (state.attributes.stop_name || "").replace(filterRegex, "").trim();
    const finalName = this._config.stop_name_override || defaultName;
    if(this.querySelector("#led-title").innerText !== finalName) this.querySelector("#led-title").innerText = finalName;

    const visibleRows = departures.slice(0, this._config.anzahl);
    let existingRows = Array.from(board.children);

    const warningSvg = `<svg style="width:18px;height:18px;margin-bottom:-2px;margin-right:4px;" viewBox="0 0 24 24"><path fill="currentColor" d="M13,14H11V10H13M13,18H11V16H13M1,21H23L12,2L1,21Z" /></svg>`;

    visibleRows.forEach((d, i) => {
      const infoLow = (d.infos || "").toLowerCase();
      const isCancelled = d.canceled || d.cancelled || infoLow.includes("fällt aus") || infoLow.includes("entfällt");
      const isNow = d.countdown === 0 && !d.isGone && !isCancelled;
      
      let lineT = this._getRouteName(d); 

      let infoText = "";
      if (isCancelled) { const ci = this._cancelInfo(d); infoText = ci ? `FAHRT FÄLLT AUS +++ ${ci}` : "FAHRT FÄLLT AUS"; }
      else if (d.infos && d.infos.length > 3) {
          let cleanInfo = d.infos.replace("Niederflurfahrzeug", "").replace(/\n/g, " ").trim();
          if (cleanInfo.length > 2) infoText = cleanInfo;
      }

      let timeHtml = "";
      let delayHtml = "";
      if (!isCancelled && !isNow) delayHtml = this._delayTag(d, "delay-info", false);
      
      // STRIKETHROUGH FÜR ZEIT
      if (isCancelled) timeHtml = `<span style="text-decoration: line-through;">${d.scheduled}</span>`; 
      else if (isNow) timeHtml = `0<span class='min-small'>'</span>`; 
      else if (d.isGone) timeHtml = `${d.scheduled}`;
      else if (this._config.time_format === "absolute" || d.countdown >= 45) timeHtml = d.scheduled;
      else timeHtml = `${d.countdown}<span class='min-small'>'</span>`;
      
      const finalTimeContent = delayHtml + timeHtml;

      let row = existingRows[i];
      if (!row) {
        row = document.createElement("div");
        row.className = "matrix-row";
        row.dataset.rowId = "row_" + i;
        row.innerHTML = `
          <div class="col-line"></div>
          <div class="col-dest">
             <div class="dest-static"><span class="dest-inner"></span></div>
             <div class="info-ticker"><span class="ticker-inner"></span></div>
          </div>
          <div class="col-min"></div>
        `;
        board.appendChild(row);
      }

      const hasInfo = infoText !== "" && !isNow && !d.isGone;
      
      if(!hasInfo && this._animTimers.has(row.dataset.rowId)) {
          clearTimeout(this._animTimers.get(row.dataset.rowId));
          this._animTimers.delete(row.dataset.rowId);
          row.classList.remove("mode-ticker");
      }

      const elLine = row.querySelector(".col-line");
      const elDestInner = row.querySelector(".dest-inner");

      if (isCancelled) {
          row.classList.add("is-cancelled");
          elDestInner.style.textDecoration = "line-through";
      } else {
          row.classList.remove("is-cancelled");
          elDestInner.style.textDecoration = "none";
      }
      
      row.classList.toggle("is-gone", !!d.isGone);
      
      if(elLine.innerText !== lineT) elLine.innerText = lineT;

      if(elDestInner.innerText !== d.direction) {
          elDestInner.innerText = d.direction;
          elDestInner.classList.remove("ping-pong-scroll");
          elDestInner.style.transform = "translateX(0)";
          setTimeout(() => {
             const parent = row.querySelector(".col-dest");
             // 2 PIXEL TOLERANZ HINZUGEFÜGT
             if (!parent.offsetWidth) { /* noch nicht sichtbar */ }
             else if (elDestInner.scrollWidth > parent.offsetWidth - 2) {
                const diff = parent.offsetWidth - elDestInner.scrollWidth;
                elDestInner.style.setProperty('--scroll-dist', `${diff - 10}px`);
                elDestInner.classList.add("ping-pong-scroll");
             }
          }, 50);
      }

      const elInfoInner = row.querySelector(".ticker-inner");
      const fullInfoHtml = warningSvg + infoText;
      if(hasInfo) {
          if(elInfoInner.innerHTML !== fullInfoHtml) elInfoInner.innerHTML = fullInfoHtml;
          requestAnimationFrame(() => {
              const width = elInfoInner.offsetWidth + 20; 
              this._startAnimationLoop(row, width);
          });
      }

      const elMin = row.querySelector(".col-min");
      if(elMin.innerHTML !== finalTimeContent) elMin.innerHTML = finalTimeContent;
      
      if (isNow) {
          if(!elMin.classList.contains("blink")) elMin.classList.add("blink");
      } else {
          elMin.classList.remove("blink");
      }
    });

    while (board.children.length > visibleRows.length) {
      const r = board.lastChild;
      if(r.dataset.rowId && this._animTimers.has(r.dataset.rowId)) {
          clearTimeout(this._animTimers.get(r.dataset.rowId));
          this._animTimers.delete(r.dataset.rowId);
      }
      board.removeChild(r);
    }
  }

  /* ==================================================================================
     RENDER: MAXI (Classic)
     ================================================================================== */
  _renderMaxi(state, departures) {
    const FONT = this._config.font_family ? `'${this._config.font_family}', sans-serif` : "'Exo 2', sans-serif";
    const badgeRadius = (this._config.badge_round === false) ? 6 : 16;
    const showInfo = this._config.show_info !== false;

    if (!this.querySelector("ha-card") || this._currentLayout !== 'maxi') {
      this._currentLayout = 'maxi';
      this.innerHTML = `
        <style>
          @font-face { font-family: 'Skyfont'; src: url('/local/Skyfont-NonCommercial.otf') format('opentype'); }
          ha-card { background: var(--ha-card-background, var(--card-background-color, #1c1c1c)); border-radius: 16px !important; padding: 12px !important; color: white !important; font-family: ${FONT} !important; overflow: hidden !important; height: 100%; width: 100%; box-sizing: border-box; display: flex; flex-direction: column; min-height: 0; }
          .header-box { display: flex; align-items: center; gap: 10px; border-bottom: 1px solid rgba(255,255,255,0.1); margin-bottom: 8px; padding-bottom: 8px; flex-shrink: 0; }
          .stop-logo { height: 28px; width: 28px; object-fit: contain; }
          .stop-title { font-size: 22px; font-weight: 800; }
          .rows-container { display: flex; flex-direction: column; gap: 6px; flex: 1; overflow-y: auto; min-height: 0; }
          .row { display: flex; align-items: center; background: rgba(255,255,255,0.05); border-radius: 10px; padding: 5px 10px; position: relative; min-height: 48px; border-left: 4px solid transparent; }
          .line-badge { min-width: 40px; height: 32px; border-radius: ${badgeRadius}px; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 18px; color: white; margin-right: 10px; }
          .main-body { flex: 1; overflow: hidden; display: flex; flex-direction: column; justify-content: center; }
          .dest-wrap { overflow: hidden; white-space: nowrap; }
          .dest { font-size: 22px; font-weight: 700; color: #fff; white-space: nowrap; display: inline-block; }
          .ping-pong-scroll { animation: scroll-pingpong 8s linear infinite alternate; --scroll-dist: -50px; }
          @keyframes scroll-pingpong { 0%, 15% { transform: translateX(0); } 85%, 100% { transform: translateX(var(--scroll-dist)); } }
          .count-box-wrapper { display: flex; flex-direction: column; align-items: flex-end; min-width: 80px; }
          .count-box { font-size: 25px; font-weight: 800; line-height: 1; display: flex; align-items: baseline; justify-content: flex-end; white-space: nowrap; }
          .time-small { font-size: 12px; color: #bbb; margin-top: 2px; }
          .delay-red { color: #ff5252; font-weight: 600; }
          .min-u { font-size: 13px; color: #777; margin-left: 3px; font-weight: 600; }
          .gone-txt { text-decoration: line-through; color: #777; }
          .is-cancelled { opacity: 0.6; }
          .is-cancelled .dest { text-decoration: line-through; color: #ff5252; }
          @keyframes bB { 0%, 100% { border-left-color: #4caf50; } 50% { border-left-color: transparent; } }
          .dots { display: flex; justify-content: flex-end; gap: 4px; height: 18px; align-items: center; padding-right: 5px;}
          .dots span { width: 7px; height: 7px; background: #4caf50; border-radius: 50%; animation: dAn 1.5s infinite; opacity: 0.2; }
          .dots span:nth-child(2) { animation-delay: 0.3s; }
          .dots span:nth-child(3) { animation-delay: 0.6s; }
          @keyframes dAn { 0%, 100% { opacity: 0.2; } 50% { opacity: 1; } }
          .row-info { margin-top: 2px; background: rgba(0,0,0,0.3); border-radius: 4px; padding: 1px 6px; font-size: 12px; color: #fff; display: flex; align-items: center; gap: 8px; overflow: hidden; font-weight: 600; }
          .mq-w { flex: 1; overflow: hidden; white-space: nowrap; position: relative; height: 18px; }
          .mq-t { display: inline-block; padding-left: 100%; animation: mMo 25s linear infinite; will-change: transform; line-height: 18px; }
          @keyframes mMo { 0% { transform: translateX(0); } 100% { transform: translateX(-100%); } }
          .alert-style { background: #d32f2f !important; border: 1px solid #ff8a80; }
          .alert-txt { color: white !important; font-weight: 800; text-transform: uppercase; }
          @media (max-width: 450px) {
            .line-badge { min-width: 35px; height: 28px; font-size: 16px; }
            .dest { font-size: 19px; }
            .count-box { font-size: 22px; }
          }
        </style>
        <ha-card>
          <div class="header-box">
            <img class="stop-logo" src="${STOP_SIGN}">
            <div class="stop-title" id="maxi-title"></div>
          </div>
          <div class="rows-container" id="maxi-list"></div>
        </ha-card>
      `;
    }

    const container = this.querySelector("#maxi-list");
    
    // *** BUGFIX FÜR DEN DATEI-EDITOR IN HOME ASSISTANT ***
    const filterRegex = /^(Linz\/Donau|Leonding|Linz)[,\s]+/i;
    const defaultName = (state.attributes.stop_name || "").replace(filterRegex, "").trim();
    
    this.querySelector("#maxi-title").innerText = this._config.stop_name_override || defaultName;

    const visibleRows = departures.slice(0, this._config.anzahl);
    const activeIds = [];

    visibleRows.forEach((d) => {
      const rowId = `r-${d.line}-${d.direction}-${d.scheduled}`.replace(/[^a-z0-9]/gi, "");
      activeIds.push(rowId);
      
      let rowEl = container.querySelector(`[data-id="${rowId}"]`);
      
      const infoLow = (d.infos || "").toLowerCase();
      const isCancelled = d.canceled || d.cancelled || infoLow.includes("fällt aus") || infoLow.includes("entfällt");
      const isNow = d.countdown === 0 && !d.isGone && !isCancelled;

      let timeVal;
      const dTag = !isCancelled ? this._delayTag(d, "delay-red") : "";
      let metaVal = dTag ? `${d.scheduled} ${dTag}` : d.scheduled;

      if (isCancelled) {
         timeVal = `<span style="text-decoration:line-through; color:#ff5252;">${d.scheduled}</span>`;
         metaVal = "";
      } else if (isNow) {
         timeVal = `<div class="dots"><span></span><span></span><span></span></div>`;
      } else if (d.isGone) {
         timeVal = `<span class="gone-txt">${d.scheduled}</span>`;
         metaVal = "";
      } else if (this._config.time_format === "absolute" || d.countdown >= 45) {
         timeVal = d.scheduled;
         metaVal = (this._config.time_format === "absolute" && d.countdown < 45 && !d.isGone && !isNow) ? `in ${d.countdown} Min` : ""; 
      } else {
         timeVal = `${d.countdown}<span class="min-u">Min</span>`;
      }

      const cleanL = d.line.replace("*", "");
      let lineT = this._getRouteName(d);

      let styledInfoHtml = "";
      if (isCancelled) {
         styledInfoHtml = `
            <div class="row-info alert-style">
              <span style="color:white">⚠️</span>
              <div class="mq-w">${this._cancelInfo(d)
                ? `<div class="mq-t"><span class="alert-txt">FAHRT FÄLLT AUS</span><span> &nbsp;&nbsp; +++ &nbsp;&nbsp; ${this._cancelInfo(d).replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]))}</span></div>`
                : `<div class="mq-t" style="animation:none; padding-left:0;"><span class="alert-txt">FAHRT FÄLLT AUS</span></div>`}</div>
            </div>`;
      } else if (showInfo) {
         const infoTextRaw = (d.infos || "").replace(/\n/g, " ").trim();
         if (infoTextRaw.length > 2 && !infoTextRaw.includes("Niederflur")) {
            const parts = infoTextRaw.split(/([.,;])/);
            const buildColoredBlock = () => parts.map(part => `<span>${part}</span>`).join("");
            const block = buildColoredBlock();
            const separator = `<span> &nbsp;&nbsp; +++ &nbsp;&nbsp; </span>`;
            styledInfoHtml = `
              <div class="row-info">
                <span class="warn-icon">⚠️</span>
                <div class="mq-w"><div class="mq-t">${block}${separator}${block}</div></div>
              </div>`;
         }
      }

      if (!rowEl) {
        const tempRow = document.createElement("div");
        tempRow.setAttribute("data-id", rowId);
        tempRow.className = "row";
        tempRow.innerHTML = `
          <div class="line-badge" style="background:${LINE_COLORS[cleanL] || "#444"}">${lineT}</div>
          <div class="main-body">
            <div class="dest-wrap"><div class="dest">${d.direction}</div></div>
            <div class="info-area">${styledInfoHtml}</div>
          </div>
          <div class="count-box-wrapper">
            <div class="count-box">${timeVal}</div>
            <div class="time-meta"><span class="time-small">${metaVal}</span></div>
          </div>
        `;
        container.appendChild(tempRow);
        rowEl = tempRow;
      } else {
        const cBox = rowEl.querySelector(".count-box");
        const mBox = rowEl.querySelector(".time-small");
        const infoArea = rowEl.querySelector(".info-area");
        const badgeEl = rowEl.querySelector(".line-badge");
        if (cBox.innerHTML !== timeVal) cBox.innerHTML = timeVal;
        if (mBox.innerHTML !== metaVal) mBox.innerHTML = metaVal;
        const destEl = rowEl.querySelector(".dest");
        if (destEl && destEl.textContent !== d.direction) destEl.textContent = d.direction;
        if (infoArea && infoArea.innerHTML !== styledInfoHtml) infoArea.innerHTML = styledInfoHtml;
        if (badgeEl) {
          if (badgeEl.textContent !== lineT) badgeEl.textContent = lineT;
          badgeEl.style.background = LINE_COLORS[cleanL] || "#444";
        }
      }

      const badgeEl2 = rowEl.querySelector(".line-badge");
      if (badgeEl2) badgeEl2.style.borderRadius = `${badgeRadius}px`;

      rowEl.style.opacity = (d.isGone || isCancelled) ? "0.6" : "1";
      rowEl.style.borderLeftColor = isNow ? "#4caf50" : (d.isGone ? "#d32f2f" : "transparent");
      rowEl.style.animation = isNow ? "bB 2s infinite" : "none";
      rowEl.className = isCancelled ? "row is-cancelled" : "row";

      const destEl = rowEl.querySelector(".dest");
      const destWrap = rowEl.querySelector(".dest-wrap");
      if (destWrap && destEl) {
         // 2 PIXEL TOLERANZ HINZUGEFÜGT
         if (!destWrap.offsetWidth) { /* noch nicht sichtbar – später neu messen */ }
         else if (destEl.scrollWidth > destWrap.offsetWidth - 2) {
            const diff = destWrap.offsetWidth - destEl.scrollWidth;
            destEl.style.setProperty('--scroll-dist', `${diff - 10}px`);
            destEl.classList.add("ping-pong-scroll");
         } else {
            destEl.classList.remove("ping-pong-scroll");
         }
      }
    });

    Array.from(container.children).forEach(child => {
      if (!activeIds.includes(child.getAttribute("data-id"))) container.removeChild(child);
    });
  }

  /* ==================================================================================
     RENDER: MIDI (Compact)
     ================================================================================== */
  _renderMidi(state, departures) {
    const ROW_H = this._config.row_height || 38;
    const TIME_S = this._config.font_size || 20;
    const DEST_S = this._config.dest_size || 20;
    const BADGE_W = 48;
    const FONT = this._config.font_family ? `'${this._config.font_family}', sans-serif` : "'Exo 2', sans-serif";

    if (!this.querySelector("ha-card") || this._currentLayout !== 'midi') {
      this._currentLayout = 'midi';
      this.innerHTML = `
        <style>
          @font-face { font-family: 'Skyfont'; src: url('/local/Skyfont-NonCommercial.otf') format('opentype'); }
          ha-card { background: var(--ha-card-background, var(--card-background-color, #1c1c1c)); border-radius: 12px !important; padding: 10px !important; color: white !important; font-family: ${FONT} !important; border: 1px solid rgba(255,255,255,0.1); overflow: hidden; height: 100%; width: 100%; box-sizing: border-box; display: flex; flex-direction: column; min-height: 0; isolation: isolate; }
          .title-area { font-size: ${TIME_S}px; font-weight: 700; color: #bbb; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 4px; margin-bottom: 5px; display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
          .title-icon { height: ${Math.round(TIME_S * 1.3)}px; width: ${Math.round(TIME_S * 1.3)}px; object-fit: contain; }
          table { width: 100%; border-collapse: collapse; table-layout: fixed; flex: 1; min-height: 0; }
          tbody { display: block; height: 100%; overflow: hidden; }
          tr { display: table; width: 100%; table-layout: fixed; height: ${ROW_H}px; }
          td { vertical-align: middle; border-bottom: 1px solid rgba(255,255,255,0.05); position: relative; }
          .col-line { width: ${BADGE_W + 10}px; }
          .col-dest { width: auto; padding-left: 8px; overflow: hidden; white-space: nowrap; }
          .col-time { width: ${(this._config.show_delay === false || this._config.show_delay === "none") ? 105 : Math.round(105 + TIME_S * 1.4)}px; text-align: right; white-space: nowrap; font-weight: 800; font-size: ${TIME_S + 1}px; z-index: 5; }
          .badge { width: ${BADGE_W}px; height: ${Math.round(ROW_H * 0.8)}px; border-radius: 4px; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: ${TIME_S}px; color: white; }
          .blink-badge { animation: syncBlink 1s infinite steps(1); }
          @keyframes syncBlink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0.5; } }
          .dest-text { font-size: ${DEST_S}px; font-weight: 800; color: #fff; white-space: nowrap; display: inline-block; transition: opacity 0.2s; }
          .ping-pong-scroll { animation: scroll-pingpong 8s linear infinite alternate; --scroll-dist: -50px; }
          @keyframes scroll-pingpong { 0%, 15% { transform: translateX(0); } 85%, 100% { transform: translateX(var(--scroll-dist)); } }
          .info-overlay { position: absolute; top: 0; left: 8px; width: calc(100% - 8px); height: 100%; background: var(--ha-card-background, var(--card-background-color, #1c1c1c)); display: flex; align-items: center; opacity: 0; transition: opacity 0.4s; z-index: 2; pointer-events: none; }
          .info-overlay.visible { opacity: 1; }
          .marquee-wrap { overflow: hidden; flex: 1; position: relative; display: flex; align-items: center; height: 100%; }
          .marquee-text { white-space: nowrap; font-size: ${DEST_S - 2}px; font-weight: 600; color: #fff; display: inline-block; padding-left: 100%; }
          .animating .marquee-text { animation: scrollLeft linear forwards; }
          @keyframes scrollLeft { 0% { transform: translateX(0); } 100% { transform: translateX(-100%); } }
          .delay-red { font-size: ${Math.max(12, TIME_S - 6)}px; color: #ff5252; margin-right: 4px; font-weight: 800; }
          .is-gone { opacity: 0.3 !important; text-decoration: line-through !important; }
          .is-cancelled { opacity: 0.6; text-decoration: line-through; color: #ff5252 !important; }
          .is-cancelled .dest-text { color: #ff5252 !important; text-decoration: line-through; }
          .alert-style { background: #d32f2f; color: white !important; border: 1px solid #ff8a80; border-radius: 4px; padding: 0 4px; font-weight: 800; }
        </style>
        <ha-card>
          <div class="title-area">
            <img class="title-icon" src="${STOP_SIGN}">
            <span class="stop-name" id="midi-title"></span>
          </div>
          <table><tbody id="midi-list"></tbody></table>
        </ha-card>
      `;
    }

    const list = this.querySelector("#midi-list");
    
    // *** BUGFIX FÜR DEN DATEI-EDITOR IN HOME ASSISTANT ***
    const filterRegex = /^(Linz\/Donau|Leonding|Linz)[,\s]+/i;
    const defaultName = (state.attributes.stop_name || "").replace(filterRegex, "").trim();
    
    this.querySelector("#midi-title").innerText = this._config.stop_name_override || defaultName;

    const visibleRows = departures.slice(0, this._config.anzahl);
    const activeIds = [];

    visibleRows.forEach((d) => {
      const rowId = `r-${d.line}-${d.scheduled}-${d.direction}`.replace(/[^a-z0-9]/gi, "");
      activeIds.push(rowId);
      
      let row = list.querySelector(`[data-id="${rowId}"]`);
      const infoLow = (d.infos || "").toLowerCase();
      const isCancelled = d.canceled || d.cancelled || infoLow.includes("fällt aus") || infoLow.includes("entfällt");
      const isNow = d.countdown === 0 && !d.isGone && !isCancelled;
      const cleanL = d.line.replace("*", "");
      let lineT = this._getRouteName(d);

      if (!row) {
        row = document.createElement("tr");
        row.setAttribute("data-id", rowId);
        row.innerHTML = `<td class="col-line"><div class="badge"></div></td><td class="col-dest"><div class="dest-text"></div><div class="info-overlay"><span style="margin-right:5px">⚠️</span><div class="marquee-wrap"><div class="marquee-text"></div></div></div></td><td class="col-time"></td>`;
        list.appendChild(row);
        row._state = 'dest'; row._next = Date.now() + 10000;
      }
      row.className = d.isGone ? 'is-gone' : (isCancelled ? 'is-cancelled' : '');
      const b = row.querySelector(".badge");
      if(b.innerText !== lineT) b.innerText = lineT;
      b.style.background = LINE_COLORS[cleanL] || "#444";
      b.classList.toggle("blink-badge", isNow);

      const timeCol = row.querySelector(".col-time");
      const setTime = (h) => { if (timeCol._h !== h) { timeCol._h = h; timeCol.innerHTML = h; } };   // nur bei Änderung neu schreiben
      const delayText = !isCancelled ? this._delayTag(d, "delay-red") : "";

      if (isCancelled) setTime(`<span style="text-decoration: line-through; color: #ff5252; opacity: 0.9;">${d.scheduled}</span>`);
      else if (isNow) setTime(`<div style="display:flex;justify-content:flex-end;" title="Abfahrt jetzt"><ha-icon icon="${vehicleIcon(d.line)}" style="--mdc-icon-size:22px;color:${LINE_COLORS[cleanL] || "#4caf50"};"></ha-icon></div>`);
      else if (this._config.time_format === "absolute" || d.isGone || d.countdown >= 45) setTime(`${delayText}${d.scheduled}`);
      else setTime(`${delayText}${d.countdown}<span style="font-size:${TIME_S-3}px;opacity:0.6;margin-left:2px">Min</span>`);

      const destEl = row.querySelector(".dest-text");
      if(destEl.innerText !== d.direction) destEl.innerText = d.direction;
      destEl.style.fontSize = `${DEST_S}px`;

      const col = row.querySelector(".col-dest");
      if (col && destEl) {
         // 2 PIXEL TOLERANZ HINZUGEFÜGT
         if (!col.offsetWidth) { /* noch nicht sichtbar – später neu messen */ }
         else if (destEl.scrollWidth > col.offsetWidth - 2) {
            const diff = col.offsetWidth - destEl.scrollWidth;
            destEl.style.setProperty('--scroll-dist', `${diff - 10}px`);
            destEl.classList.add("ping-pong-scroll");
         } else {
            destEl.classList.remove("ping-pong-scroll");
         }
      }

      const overlay = row.querySelector(".info-overlay");
      const marquee = row.querySelector(".marquee-text");
      const wrap = row.querySelector(".marquee-wrap");
      const hideDest = (shouldHide) => { destEl.style.opacity = shouldHide ? "0" : "1"; };

      if (isCancelled) {
        const ci = this._cancelInfo(d);                       // Hinweis läuft auch bei Ausfall
        const txt = ci ? `FAHRT FÄLLT AUS +++ ${ci}` : "FAHRT FÄLLT AUS";
        if (marquee.innerText !== txt) { marquee.innerText = txt; marquee.className = "marquee-text alert-style"; }
        const dur = Math.max(7, txt.length * 0.22);
        if (Date.now() > row._next) {
          row._state = (row._state === 'dest') ? 'warn' : 'dest';
          row._next = Date.now() + (row._state === 'warn' && ci ? dur * 1000 + 500 : 5000);
          if (row._state === 'warn') {
            overlay.classList.add("visible"); hideDest(true);
            if (ci) { wrap.classList.add("animating"); marquee.style.animationDuration = `${dur}s`; } else wrap.classList.remove("animating");
          } else { overlay.classList.remove("visible"); wrap.classList.remove("animating"); hideDest(false); }
        }
      } else if (d.infos && d.infos.length > 5 && !isNow && !d.isGone) {
        const infoText = d.infos.replace(/\n/g, " ").replace("Niederflurfahrzeug", "").trim();
        if (marquee.innerText !== infoText) { marquee.innerText = infoText; marquee.className = "marquee-text"; }
        const duration = Math.max(7, infoText.length * 0.22);
        if (Date.now() > row._next) {
          if (row._state === 'dest') {
             row._state = 'info'; row._next = Date.now() + (duration * 1000) + 500;
             overlay.classList.add("visible"); wrap.classList.add("animating"); marquee.style.animationDuration = `${duration}s`; hideDest(true);
          } else {
             row._state = 'dest'; row._next = Date.now() + 10000;
             overlay.classList.remove("visible"); wrap.classList.remove("animating"); hideDest(false);
          }
        }
      } else {
        overlay.classList.remove("visible"); hideDest(false);
      }
    });

    Array.from(list.children).forEach(c => { if (!activeIds.includes(c.getAttribute("data-id"))) list.removeChild(c); });
  }

  /* ==================================================================================
     RENDER: MINI (Minimal)
     ================================================================================== */
  _renderMini(state, departures) {
    const ROW_H = this._config.row_height || 32;
    const TIME_S = this._config.font_size || 14;
    const DEST_S = this._config.dest_size || 14;
    const B_SIZE = this._config.badge_size || 24; 
    const B_ROUND = this._config.badge_round !== false; 
    const B_RADIUS = B_ROUND ? "50%" : "3px"; 
    const B_FONT = Math.round(B_SIZE * 0.60); 
    const FONT = this._config.font_family ? `'${this._config.font_family}', sans-serif` : "'Exo 2', sans-serif";

    if (!this.querySelector("ha-card") || this._currentLayout !== 'mini') {
      this._currentLayout = 'mini';
      this.innerHTML = `
        <style>
          @font-face { font-family: 'Skyfont'; src: url('/local/Skyfont-NonCommercial.otf') format('opentype'); }
          ha-card { background: var(--ha-card-background, var(--card-background-color, #1c1c1c)); border-radius: 10px !important; padding: 8px !important; color: white !important; font-family: ${FONT} !important; border: 1px solid rgba(255,255,255,0.1); overflow: hidden; height: 100%; width: 100%; box-sizing: border-box; display: flex; flex-direction: column; min-height: 0; isolation: isolate; }
          .title-area { font-size: ${TIME_S}px; font-weight: 700; color: #bbb; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 2px; margin-bottom: 2px; display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
          .title-icon { height: ${Math.round(TIME_S * 1.2)}px; width: ${Math.round(TIME_S * 1.2)}px; object-fit: contain; }
          table { width: 100%; border-collapse: collapse; table-layout: fixed; flex: 1; min-height: 0; }
          tbody { display: block; height: 100%; overflow: hidden; }
          tr { display: table; width: 100%; table-layout: fixed; height: ${ROW_H}px; }
          td { vertical-align: middle; border-bottom: 1px solid rgba(255,255,255,0.05); position: relative; }
          .col-line { width: ${B_SIZE + 4}px; }
          .col-dest { width: auto; padding-left: 3px; overflow: hidden; white-space: nowrap; }
          .col-time { width: 50px; text-align: right; font-weight: 800; font-size: ${TIME_S}px; z-index: 5; }
          .badge { width: ${B_SIZE}px; height: ${B_SIZE}px; border-radius: ${B_RADIUS}; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: ${B_FONT}px; color: white; }
          .blink-badge { animation: syncBlink 1s infinite steps(1); }
          @keyframes syncBlink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0.5; } }
          .dest-text { font-size: ${DEST_S}px; font-weight: 700; color: #fff; white-space: nowrap; display: inline-block; transition: opacity 0.2s; }
          .ping-pong-scroll { animation: scroll-pingpong 8s linear infinite alternate; --scroll-dist: -50px; }
          @keyframes scroll-pingpong { 0%, 15% { transform: translateX(0); } 85%, 100% { transform: translateX(var(--scroll-dist)); } }
          .info-overlay { position: absolute; top: 0; left: 3px; width: calc(100% - 3px); height: 100%; background: var(--ha-card-background, var(--card-background-color, #1c1c1c)); display: flex; align-items: center; opacity: 0; transition: opacity 0.4s; z-index: 2; pointer-events: none; }
          .info-overlay.visible { opacity: 1; }
          .marquee-wrap { overflow: hidden; flex: 1; position: relative; display: flex; align-items: center; height: 100%; }
          .marquee-text { white-space: nowrap; font-size: ${DEST_S - 2}px; font-weight: 600; color: #fff; display: inline-block; padding-left: 100%; }
          .animating .marquee-text { animation: scrollLeft linear forwards; }
          @keyframes scrollLeft { 0% { transform: translateX(0); } 100% { transform: translateX(-100%); } }
          .delay-red { font-size: ${Math.max(10, TIME_S - 3)}px; color: #ff5252; margin-right: 2px; font-weight: 800; }
          .is-gone { opacity: 0.3 !important; text-decoration: line-through !important; }
          .is-cancelled { opacity: 0.6; text-decoration: line-through; color: #ff5252 !important; }
          .is-cancelled .dest-text { color: #ff5252 !important; text-decoration: line-through; }
          .alert-style { background: #d32f2f; color: white !important; border: 1px solid #ff8a80; border-radius: 4px; padding: 0 4px; font-weight: 800; }
        </style>
        <ha-card>
          <div class="title-area">
            <img class="title-icon" src="${STOP_SIGN}">
            <span class="stop-name" id="mini-title"></span>
          </div>
          <table><tbody id="mini-list"></tbody></table>
        </ha-card>
      `;
    }

    const list = this.querySelector("#mini-list");
    
    // *** BUGFIX FÜR DEN DATEI-EDITOR IN HOME ASSISTANT ***
    const filterRegex = /^(Linz\/Donau|Leonding|Linz)[,\s]+/i;
    const defaultName = (state.attributes.stop_name || "").replace(filterRegex, "").trim();
    
    this.querySelector("#mini-title").innerText = this._config.stop_name_override || defaultName;

    const visibleRows = departures.slice(0, this._config.anzahl);
    const activeIds = [];

    visibleRows.forEach((d) => {
      const rowId = `r-${d.line}-${d.scheduled}-${d.direction}`.replace(/[^a-z0-9]/gi, "");
      activeIds.push(rowId);
      
      let row = list.querySelector(`[data-id="${rowId}"]`);
      const infoLow = (d.infos || "").toLowerCase();
      const isCancelled = d.canceled || d.cancelled || infoLow.includes("fällt aus") || infoLow.includes("entfällt");
      const isNow = d.countdown === 0 && !d.isGone && !isCancelled;
      const cleanL = d.line.replace("*", "");
      let lineT = this._getRouteName(d);

      if (!row) {
        row = document.createElement("tr");
        row.setAttribute("data-id", rowId);
        row.innerHTML = `<td class="col-line"><div class="badge"></div></td><td class="col-dest"><div class="dest-text"></div><div class="info-overlay"><span style="margin-right:5px">⚠️</span><div class="marquee-wrap"><div class="marquee-text"></div></div></div></td><td class="col-time"></td>`;
        list.appendChild(row);
        row._state = 'dest'; row._next = Date.now() + 10000;
      }
      row.className = d.isGone ? 'is-gone' : (isCancelled ? 'is-cancelled' : '');
      const b = row.querySelector(".badge");
      if(b.innerText !== lineT) b.innerText = lineT;
      b.style.background = LINE_COLORS[cleanL] || "#444";
      b.classList.toggle("blink-badge", isNow);
      b.style.borderRadius = B_RADIUS; 

      const timeCol = row.querySelector(".col-time");
      const setTime = (h) => { if (timeCol._h !== h) { timeCol._h = h; timeCol.innerHTML = h; } };   // nur bei Änderung neu schreiben
      const delayText = !isCancelled ? this._delayTag(d, "delay-red") : "";

      if (isCancelled) setTime(`<span style="text-decoration: line-through; color: #ff5252; opacity: 0.9;">${d.scheduled}</span>`);
      else if (isNow) setTime(`<div style="display:flex;justify-content:flex-end;" title="Abfahrt jetzt"><ha-icon icon="${vehicleIcon(d.line)}" style="--mdc-icon-size:${Math.round(B_SIZE*0.9)}px;color:${LINE_COLORS[cleanL] || "#4caf50"};"></ha-icon></div>`);
      else if (this._config.time_format === "absolute" || d.isGone || d.countdown >= 45) setTime(`${delayText}${d.scheduled}`);
      else setTime(`${delayText}${d.countdown}`);

      const destEl = row.querySelector(".dest-text");
      
      let finalDestText = d.direction;
      if (isCancelled) finalDestText = `${d.direction} ⚠️ FÄLLT AUS`;
      
      if(destEl.innerText !== finalDestText) destEl.innerText = finalDestText;
      destEl.style.fontSize = `${DEST_S}px`;

      const col = row.querySelector(".col-dest");
      if (col && destEl) {
         // 2 PIXEL TOLERANZ HINZUGEFÜGT
         if (!col.offsetWidth) { /* noch nicht sichtbar – später neu messen */ }
         else if (destEl.scrollWidth > col.offsetWidth - 2) {
            const diff = col.offsetWidth - destEl.scrollWidth;
            destEl.style.setProperty('--scroll-dist', `${diff - 10}px`);
            destEl.classList.add("ping-pong-scroll");
         } else {
            destEl.classList.remove("ping-pong-scroll");
         }
      }

      const overlay = row.querySelector(".info-overlay");
      const marquee = row.querySelector(".marquee-text");
      const wrap = row.querySelector(".marquee-wrap");
      const hideDest = (shouldHide) => { destEl.style.opacity = shouldHide ? "0" : "1"; };

      if (isCancelled && this._cancelInfo(d)) {
        // Ausfall mit Hinweis: Hinweis läuft im Wechsel mit "Ziel ⚠️ FÄLLT AUS"
        const infoText = this._cancelInfo(d);
        if (marquee.innerText !== infoText) { marquee.innerText = infoText; marquee.className = "marquee-text"; }
        const duration = Math.max(7, infoText.length * 0.22);
        if (Date.now() > row._next) {
          if (row._state === 'dest') {
             row._state = 'info'; row._next = Date.now() + (duration * 1000) + 500;
             overlay.classList.add("visible"); wrap.classList.add("animating"); marquee.style.animationDuration = `${duration}s`; hideDest(true);
          } else {
             row._state = 'dest'; row._next = Date.now() + 10000;
             overlay.classList.remove("visible"); wrap.classList.remove("animating"); hideDest(false);
          }
        }
      } else if (isCancelled) {
         overlay.classList.remove("visible");
         hideDest(false); 
      } else if (d.infos && d.infos.length > 5 && !isNow && !d.isGone) {
        const infoText = d.infos.replace(/\n/g, " ").replace("Niederflurfahrzeug", "").trim();
        if (marquee.innerText !== infoText) { marquee.innerText = infoText; marquee.className = "marquee-text"; }
        const duration = Math.max(7, infoText.length * 0.22);
        if (Date.now() > row._next) {
          if (row._state === 'dest') {
             row._state = 'info'; row._next = Date.now() + (duration * 1000) + 500;
             overlay.classList.add("visible"); wrap.classList.add("animating"); marquee.style.animationDuration = `${duration}s`; hideDest(true);
          } else {
             row._state = 'dest'; row._next = Date.now() + 10000;
             overlay.classList.remove("visible"); wrap.classList.remove("animating"); hideDest(false);
          }
        }
      } else {
        overlay.classList.remove("visible"); hideDest(false);
      }
    });

    Array.from(list.children).forEach(c => { if (!activeIds.includes(c.getAttribute("data-id"))) list.removeChild(c); });
  }

  /* ==================================================================================
     RENDER: HALTESTELLEN-SÄULE (im Stil der Anzeigen an Linzer Haltestellen)
     Nur die Tafel selbst – ohne Mast, ohne Kartenhintergrund.
     ================================================================================== */
  _renderStele(state, departures) {
    const LED = this._config.stele_led_color || "#4dff5e";
    const esc = (t) => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

    const compact = this._config.stele_compact === true;
    const showLabels = this._config.stele_labels !== false;

    if (!this.querySelector("ha-card") || this._currentLayout !== 'stele') {
      this._currentLayout = 'stele';
      this._steleDrawn = [];
      this.innerHTML = `
        <style>
          ha-card.st-card {
            background: transparent !important; box-shadow: none !important; border: none !important;
            display: block; width: 100%; padding: 0 !important; overflow: visible !important; container-type: inline-size;
            --st-led: ${LED};
          }
          .st-wrap { width: 100%; font-family: Arial, "Helvetica Neue", Helvetica, sans-serif; color: #1d1d1b; }

          /* --- Kopf mit Bogen --- */
          .st-head {
            position: relative; background: linear-gradient(180deg, #ffffff 0%, #f1f1ef 100%);
            border: 1px solid #c7cacc; border-bottom: none;
            border-radius: 50% 50% 0 0 / 34cqw 34cqw 0 0;
            padding: 5cqw 6cqw 2.6cqw; text-align: center;
            box-shadow: inset 0 -0.6cqw 0 rgba(0,0,0,0.04);
          }
          .st-h {
            width: 19cqw; height: 19cqw; margin: 0 auto 2cqw; border-radius: 50%;
            background: #f6b70f; border: 1.6cqw solid #1f8a55; box-sizing: border-box;
            display: flex; align-items: center; justify-content: center;
            color: #1b6b43; font-weight: 700; font-size: 13cqw; line-height: 1; font-family: Arial, sans-serif;
          }
          .st-name { font-weight: 700; font-size: 6.6cqw; line-height: 1.15; letter-spacing: -0.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .st-lines { text-align: left; font-size: 4.6cqw; margin-top: 1.6cqw; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

          /* --- Fuge zwischen Kopf und Anzeige --- */
          .st-joint { height: 1.4cqw; background: linear-gradient(180deg, #b9bcbe, #dfe1e2); border-left: 1px solid #c7cacc; border-right: 1px solid #c7cacc; }

          /* --- Anzeigefeld --- */
          .st-body {
            background: linear-gradient(180deg, #fbfbfa 0%, #f0f0ee 100%);
            border: 1px solid #c7cacc; border-top: none; border-radius: 0 0 2.4cqw 2.4cqw;
            padding: 3.4cqw 4.6cqw 4cqw;
          }
          /* Kompakt (Badge): nur Anzeigefeld, rundum abgerundet, schmaler Rand */
          .st-compact .st-body { border-top: 1px solid #c7cacc; border-radius: 2cqw; padding: 2cqw 2.6cqw 2.6cqw; }
          .st-compact .st-body.no-labels { padding-top: 2.6cqw; }
          /* Spaltenköpfe exakt über dem 24-Zeichen-Raster: "Ziel" beginnt bei Zeichen 5 */
          /* "Linie" endet genau am Ende der Liniennummer (Kästchen 3), "Ziel" beginnt am Zieltext (Kästchen 6) */
          .st-labels { display: grid; grid-template-columns: calc(1.2% + 97.6% * 37.5 / 312) calc(97.6% * 29 / 312) 1fr auto;
                       align-items: end; font-size: 4.6cqw; line-height: 1.12; margin-bottom: 1.8cqw; color: #2a2a28; }
          .st-labels .lab-line { text-align: right; }
          .st-labels .lab-time { text-align: right; }

          .st-rows { display: flex; flex-direction: column; gap: 2.8cqw; }
          .st-row {
            background-color: #0b0e0c; border-radius: 0.5cqw;
            box-shadow: inset 0 0 0 0.3cqw #1a1f1c;
            padding: 0.6cqw 1.2%; box-sizing: border-box; line-height: 0;
          }
          /* 24 Felder à 8 x 16 LED-Plättchen (+ Fuge) */
          .st-row canvas { display: block; width: 100%; aspect-ratio: ${(STELE_COLS * STELE_CELL_W) / (STELE_CELL_H * STELE_DOT_ASPECT)} / 1; }

          /* --- Fußbereich --- */
          .st-foot { position: relative; margin-top: 6cqw; min-height: 10cqw; display: flex; justify-content: flex-end; align-items: flex-end; }
          .st-foot img { width: 62%; max-height: 18cqw; object-fit: contain; object-position: right bottom; display: block; }
          .st-clock { position: absolute; left: 0; bottom: 0; font-size: 3.6cqw; color: #8a8d8f; font-variant-numeric: tabular-nums; }
          .st-source { font-size: 3.6cqw; color: #8a8d8f; line-height: 1; }
        </style>
        <ha-card class="st-card">
          <div class="st-wrap${compact ? " st-compact" : ""}">
            ${compact ? `` : `
            <div class="st-head">
              <div class="st-h">H</div>
              <div class="st-name" id="st-title"></div>
              <div class="st-lines" id="st-lines"></div>
            </div>
            <div class="st-joint"></div>`}
            <div class="st-body${showLabels ? "" : " no-labels"}">
              ${showLabels ? `<div class="st-labels"><span class="lab-line">Linie</span><span></span><span>Ziel</span><span class="lab-time">Abfahrt<br>in Min.</span></div>` : ``}
              <div class="st-rows" id="st-rows"></div>
              ${compact ? `` : `
              <div class="st-foot">
                ${this._config.stele_footer_image ? `<img src="${esc(this._config.stele_footer_image)}" alt="">` : `<div class="st-source">Datenquelle: linzag.at</div>`}
                ${this._config.stele_clock !== false && this._config.stele_info_row !== true ? `<div class="st-clock" id="clock"></div>` : ``}
              </div>`}
            </div>
          </div>
        </ha-card>
      `;
    }

    this._updateClockDisplay();

    // Titel
    const filterRegex = /^(Linz\/Donau|Leonding|Linz)[,\s]+/i;
    const defaultName = (state.attributes.stop_name || "").replace(filterRegex, "").trim();
    const title = this._config.stop_name_override || defaultName;
    const titleEl = this.querySelector("#st-title");
    if (titleEl && titleEl.textContent !== title) titleEl.textContent = title;

    // Linien-Zeile: manuell oder automatisch aus allen Abfahrten der Haltestelle
    let lines = (this._config.stele_lines || "").split(",").map(s => s.trim()).filter(Boolean);
    if (!lines.length) {
      const all = (state.attributes.departureList || []).filter(d => d && d.line).map(d => String(d.line).replace("*", ""));
      lines = [...new Set(all)].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    }
    const linesText = lines.length ? `${lines.length === 1 ? "Linie" : "Linien"} ${lines.join(",")}` : "";
    const linesEl = this.querySelector("#st-lines");
    if (linesEl && linesEl.textContent !== linesText) linesEl.textContent = linesText;

    // Zeilen aufbauen – 24 Felder:
    //   1-3 Liniennummer (rechtsbündig) | 4 Zusatz (a, *, s, b …) | 5 leer
    //   6-21 Ziel bzw. Sonderinformation (16 Felder, läuft Feld für Feld, wenn zu lang)
    //   22-24 Abfahrtsminuten (rechtsbündig, max. 99 – wie an der echten Anzeige)
    // Bereits abgefahrene Fahrten zeigt die echte Anzeige nicht.
    const count = Math.max(1, Number(this._config.anzahl) || 4);
    // Die echte Anzeige zeigt nur Abfahrten bis 99 Minuten
    // Letzte Zeile optional mit Datum, Uhrzeit und Temperatur
    const infoRow = this._config.stele_info_row === true;
    const depRows = infoRow ? count - 1 : count;
    const upcoming = departures.filter(d => !d.isGone && !(typeof d.countdown === "number" && d.countdown > 99));
    const visible = this._steleOnce(upcoming, depRows);
    const rows = [];
    for (let i = 0; i < depRows; i++) {
      const d = visible[i];
      if (!d) { rows.push({ id: `leer-${i}`, prefix: "", segments: [{ text: "", ticker: false }], min: "", blink: false }); continue; }
      const infoLow = (d.infos || "").toLowerCase();
      const isCancelled = d.canceled || d.cancelled || infoLow.includes("fällt aus") || infoLow.includes("entfällt");
      const isNow = d.countdown === 0 && !isCancelled;

      // Liniennummer + Zusatzbezeichnung trennen ("11s" -> "11" + "s", "27*" -> "27" + "*", "N82" bleibt)
      const name = String(this._getRouteName(d) || "");
      const m = /^(.{1,3}?)([a-zA-Z*])$/.exec(name);
      const base = (m && /\d/.test(m[1])) ? m[1] : name.slice(0, 3);
      const suffix = (m && /\d/.test(m[1])) ? m[2] : "";
      const prefix = base.padStart(3) + (suffix || " ") + " ";

      let minTxt;
      if (isCancelled) minTxt = "";     // Ausfall: Minutenfeld leer, keine Uhrzeit
      else if (isNow) minTxt = "";      // Abfahrt jetzt: Minutenfeld leer, dafür blinkt Kästchen 5
      else minTxt = String(d.countdown);

      // Ziel + Sonderinformationen wechseln sich im Zielfeld ab.
      // Sonderinformationen (Verspätung, Fällt aus …) laufen als Laufschrift von rechts nach links durch.
      const segments = [{ text: steleShortDest(d.direction), ticker: false }];
      if (isCancelled) segments.push({ text: "Fahrt fällt aus!", ticker: false });   // genau 16 Felder: fest eingeblendet, im Wechsel mit dem Ziel
      const info = String(d.infos || "").replace(/Niederflurfahrzeug/gi, "").replace(/\s+/g, " ").replace(/^[\s+]+|[\s+]+$/g, "");
      // Bei Abfahrt "jetzt" (blinkender Block) nur das Ziel – keine Zusatzinfo
      // Hinweis läuft auch bei Ausfall (außer er sagt nur "fällt aus")
      if (!isNow && info.length > 2 && !(isCancelled && /^(fahrt\s*)?(fällt aus|entfällt)[!.\s]*$/i.test(info))) segments.push({ text: info, ticker: true });

      rows.push({
        id: `${name}|${d.direction}|${d.scheduled}`,
        prefix, segments, min: minTxt, blink: isNow,
        strike: false,                         // Ausfall: nicht durchstreichen – Ziel wechselt mit „Fahrt fällt aus!“
        warn: !!isCancelled,                   // Ausfall: Warndreieck in Feld 5
        planned: "",                           // Säule: bei Ausfall keine Uhrzeit, Minutenfeld bleibt leer
      });
    }

    if (infoRow) rows.push({ id: "info", info: true, prefix: "", segments: [{ text: "", ticker: false }], min: "", blink: false });

    const rowsEl = this.querySelector("#st-rows");
    if (rowsEl.children.length !== count) {
      rowsEl.innerHTML = Array.from({ length: count }, () => `<div class="st-row"><canvas></canvas></div>`).join("");
      if (!this._steleRO && window.ResizeObserver) {
        this._steleRO = new ResizeObserver(() => { this._steleDrawn = []; this._steleTick(); });
      }
      if (this._steleRO) { this._steleRO.disconnect(); this._steleRO.observe(rowsEl); }
    }
    this._steleDrawn = this._steleDrawn || [];
    this._steleAnim = this._steleAnim || new Map();
    // Laufschrift-Zustand nur für noch sichtbare Fahrten behalten
    const ids = new Set(rows.map(r => r.id));
    for (const k of this._steleAnim.keys()) if (!ids.has(k)) this._steleAnim.delete(k);
    this._steleRows = rows;

    if (!this._steleTimer) this._steleTimer = setInterval(() => this._steleTick(), 100);
    this._steleTick();
  }

  /* Zielfeld-Text zum Zeitpunkt "now":
     - Ziel: steht; ist es zu lang, läuft es Feld für Feld nach links (Pause am Anfang und Ende)
     - Sonderinformation: läuft immer als Laufschrift von rechts herein und links hinaus */
  /* px (nur LED-Matrix): { field: Breite des Feldes in Punkten, textW: (text) => Breite in Punkten, speed: Punkte/s }
     -> Laufschrift gleitet Punkt für Punkt statt zeichenweise zu springen. */
  _steleField(row, width, now, px = null) {
    const HOLD_START = 2000, HOLD_END = 1500, STEP = 330, SHOW_DEST = 6000, TICKER_STEP = 250;
    const segs = row.segments;
    const holdFor = (seg) => seg.ticker
      ? (px ? Math.ceil((px.field + px.textW(seg.text)) * 1000 / px.speed) : TICKER_STEP)
      : (seg.text.length > width ? HOLD_START : SHOW_DEST);
    let st = this._steleAnim.get(row.id);
    const sig = segs.map(x => x.text).join("|") + (px ? "|px" + px.field : "");
    if (!st || st.sig !== sig) {
      st = { seg: 0, off: 0, phase: "start", start: now, until: now + holdFor(segs[0]), sig };
      this._steleAnim.set(row.id, st);
    }
    const next = () => {
      st.seg = (st.seg + 1) % segs.length; st.off = 0; st.phase = "start";
      st.start = st.until;
      st.until += holdFor(segs[st.seg]);
    };
    let guard = 0;
    while (now >= st.until && guard++ < 400) {
      const seg = segs[st.seg];
      if (seg.ticker && px) { next(); continue; }        // Laufschrift ganz durchgelaufen
      if (seg.ticker) {
        // Laufschrift: Text kommt von rechts, läuft durch und verschwindet links
        st.off++;
        if (st.off > seg.text.length + width) next();
        else st.until += TICKER_STEP;
        continue;
      }
      const overflow = seg.text.length - width;
      if (overflow <= 0) {
        if (segs.length === 1) { st.until = now + 1e9; break; }
        next();
      } else if (st.phase === "start") {
        st.phase = "scroll"; st.until += STEP;
      } else if (st.phase === "scroll") {
        st.off++;
        if (st.off >= overflow) { st.phase = "end"; st.until += HOLD_END; }
        else st.until += STEP;
      } else {
        next();
      }
    }
    const seg = segs[st.seg] || { text: "", ticker: false };
    if (seg.ticker && px) return { text: seg.text, ticker: true, px: Math.max(0, Math.floor((now - st.start) * px.speed / 1000 + 0.25)) };
    if (seg.ticker) {
      const band = " ".repeat(width) + seg.text + " ".repeat(width);
      return { text: band.slice(st.off, st.off + width), ticker: true };
    }
    return { text: seg.text.slice(st.off, st.off + width).padEnd(width), ticker: false };
  }

  /* Takt für Laufschrift und Blinken – zeichnet nur Zeilen neu, die sich geändert haben */
  _steleTick() {
    if (this._currentLayout !== "stele" || !this._steleRows) {
      if (this._steleTimer) { clearInterval(this._steleTimer); this._steleTimer = null; }
      return;
    }
    const rowsEl = this.querySelector("#st-rows");
    if (!rowsEl) return;
    const now = Date.now();
    const blinkOn = Math.floor(now / 500) % 2 === 0;
    const LED = this._config.stele_led_color || "#4dff5e";
    const canvases = rowsEl.querySelectorAll("canvas");
    this._steleRows.forEach((row, r) => {
      let text = "";
      const strike = [];
      if (row.info) text = this._steleInfoText(now);
      else if (row.prefix) {
        let minW = STELE_MIN_W, minTxt = row.min;           // Felder 22-24
        if (row.planned) {
          // Ausfall: reguläre Abfahrtszeit "09:10" in Feld 20-24. Während "Fahrt fällt aus!" (16 Felder)
          // angezeigt wird, bleibt das Zeitfeld leer, damit der Text ganz hineinpasst.
          const st = this._steleAnim && this._steleAnim.get(row.id);
          const seg = row.segments[st ? st.seg : 0];
          if (!(seg && seg.text === "Fahrt fällt aus!")) { minW = row.planned.length + 1; minTxt = row.planned; }
        }
        const fieldW = STELE_COLS - 5 - minW;               // 16 Felder (6-21), bei Ausfall mit Uhrzeit 13
        // Abfahrt jetzt: in Kästchen 5 (direkt vor dem Ziel) blinkt ein gefüllter Block
        // Ausfall: in Kästchen 5 steht ein Warndreieck mit Rufzeichen
        const prefix = row.warn ? row.prefix.slice(0, 4) + "⚠" : row.blink ? row.prefix.slice(0, 4) + (blinkOn ? "■" : " ") : row.prefix;
        const field = this._steleField(row, fieldW, now);
        text = prefix + field.text + minTxt.padStart(minW);
        if (row.strike) {
          // Ausfall: Ziel (nicht die Laufschrift "Fahrt fällt aus") und Minuten durchstreichen
          const destLen = field.text.replace(/\s+$/, "").length;
          if (!field.ticker && destLen) strike.push([5, 5 + destLen]);
          if (row.min) strike.push([STELE_COLS - row.min.length, STELE_COLS]);
        }
      }
      const key = text + "|" + LED + "|" + JSON.stringify(strike);
      if (this._steleDrawn[r] !== key && canvases[r]) {
        this._steleDrawn[r] = key;
        this._drawSteleRow(canvases[r], text, LED, strike);
      }
    });
  }

  /* Jede Linie (je Richtung) zuerst einmal zeigen, damit dichte Takte (Bim alle 3 Min.)
     seltene Linien (Bus alle 30 Min.) nicht verdrängen.
       stele_once "fill": zuerst jede Linie einmal, freie Zeilen mit weiteren Abfahrten auffüllen
       stele_once "only": jede Linie nur einmal (die nächste Abfahrt), restliche Zeilen bleiben leer
     Die Reihenfolge auf der Tafel bleibt nach Abfahrtszeit sortiert. */
  _steleOnce(list, n) {
    const mode = this._config.stele_once;
    if (mode !== "fill" && mode !== "only") return list.slice(0, n);
    const key = (d) => String(this._getRouteName(d) || d.line) + "|" + d.direction;
    const seen = new Set(), pick = new Set();
    list.forEach((d, i) => { if (pick.size < n && !seen.has(key(d))) { seen.add(key(d)); pick.add(i); } });
    if (mode === "fill") list.forEach((d, i) => { if (pick.size < n) pick.add(i); });
    return list.filter((d, i) => pick.has(i));
  }

  /* Temperatur für die Info-Zeile:
       leer   = am Ort der Haltestelle (Attribut "temperature" des Sensors "Nächste Abfahrt", Open-Meteo)
       "none" = keine Temperatur
       sonst  = gewählte Entität: weather.* (Attribut temperature) oder Temperatursensor */
  _steleTemperature() {
    const sel = this._config.stele_temp_entity || "";
    if (sel === "none" || !this._hass) return "";
    const id = sel || this._config.entity;
    const st = id && this._hass.states[id];
    if (!st) return "";
    const a = st.attributes || {};
    const val = !sel ? a.temperature : (id.startsWith("weather.") ? a.temperature : parseFloat(st.state));
    if (typeof val !== "number" || !isFinite(val)) return "";
    const unit = /F/i.test(a.temperature_unit || a.unit_of_measurement || "") ? "°F" : "°C";
    return val.toFixed(1).replace(".", ",").replace(/^-0,0$/, "0,0") + unit;
  }

  /* Info-Zeile (24 Felder): "Sa 14.11.  08:57  12,4°C" – Datum links, Uhrzeit Mitte, Temperatur rechts */
  _steleInfoText(now) {
    const d = new Date(now), p2 = (n) => String(n).padStart(2, "0");
    const date = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][d.getDay()] + " " + p2(d.getDate()) + "." + p2(d.getMonth() + 1) + ".";
    const time = p2(d.getHours()) + ":" + p2(d.getMinutes());
    const temp = this._steleTemperature();
    const cells = Array(STELE_COLS).fill(" ");
    const put = (str, at) => Array.from(str).forEach((c, i) => { if (at + i >= 0 && at + i < STELE_COLS) cells[at + i] = c; });
    put(date, 0);
    put(time, 11);
    put(temp, STELE_COLS - temp.length);
    return cells.join("");
  }

  /* ===== LED-Wall als Punktmatrix: Haltestellenname, Spaltenköpfe, LED-Feld =====
     Liniennummer und Abfahrt fett (eigene Farbe, Standard Weiß), Ziel in dünner 5x7-Schrift – alles gleich hoch.
     Alle Größen beziehen sich auf die Kartenbreite (eigener Container), nicht auf das Dashboard. */
  /* Maße der Punktmatrix je nach Schrift: fein 5x7 (8 Punkte hoch) oder "Linz Dot" (13 Punkte hoch, runde Punkte) */
  _lwGeo() {
    if (this._config.led_font === "linzdot" || this._config.led_font === "lightdot")
      return { ld: true, round: true, rowH: 13, gap: 5, cols: 300, lineR: 29, sufGap: 2, destX: 44, unit: 9, warnW: 16, warnY: 0, tinyY: 8, starA: 20, starB: 9, aspect: 1 };
    return { ld: false, rowH: LW_ROW_H, gap: LW_GAP, cols: LW_COLS, lineR: LW_LINE_R, destX: LW_DEST_X, sufGap: 1, unit: 6, warnW: LW_WARN_W, warnY: 0, tinyY: 2, starA: 13, starB: 5, aspect: LW_ASPECT };
  }

  _renderLedMatrix(state, departures) {
    const c = this._config;
    const G = this._lwG = this._lwGeo();
    const BAR = c.led_bar_color || "#3a3a3a";
    const BG = c.led_bg_color || "#000000";
    const TXT = c.led_text_color || "#e8e8e8";
    const pct = (dots) => (dots / (G.cols + 2 * LW_PAD) * 100).toFixed(3) + "%";

    if (!this.querySelector("ha-card") || this._currentLayout !== "ledm" || this._lwFontBuilt !== G.ld) {
      this._currentLayout = "ledm"; this._lwFontBuilt = G.ld;
      this._lwDrawn = null;
      this.innerHTML = `
        <style>
          ha-card.lw-card { display: block; overflow: hidden; border-radius: 4px; padding: 0; background: var(--lw-bg); }
          .lw-wrap { container-type: inline-size; width: 100%; }
          .lw-bar { height: 2.4cqw; background: var(--lw-bar); }
          .lw-inner { padding: 2.2cqw 2.4cqw 2.6cqw; color: var(--lw-txt); font-family: Arial, Helvetica, sans-serif; }
          .lw-head { display: flex; align-items: baseline; justify-content: space-between; gap: 2cqw; margin-bottom: 1.6cqw; }
          .lw-title { font-size: 6.4cqw; font-weight: 700; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
          .lw-head { align-items: center; }
          .lw-name { display: flex; align-items: center; gap: 1.6cqw; min-width: 0; flex: 1 1 auto; }
          .lw-logo { flex: 0 0 auto; height: 6.8cqw; width: 6.8cqw; object-fit: contain; }
          .lw-clockbox { flex: 0 0 auto; width: 22.5cqw; background: #161616; border: 0.6cqw solid #2a2a2a; }
          .lw-clockbox canvas { display: block; width: 100%; }
          .lw-labels { position: relative; height: 4.6cqw; font-size: 3cqw; margin-bottom: 1cqw; }
          .lw-labels span { position: absolute; top: 0; border-left: 2px solid var(--lw-txt); padding-left: .7cqw; line-height: 4.6cqw; }
          .lw-panel { background: #161616; border: 0.7cqw solid #2a2a2a; }
          .lw-panel canvas { display: block; width: 100%; }
        </style>
        <ha-card class="lw-card" style="--lw-bg:${BG};--lw-bar:${BAR};--lw-txt:${TXT}">
          <div class="lw-wrap">
            <div class="lw-bar"></div>
            <div class="lw-inner">
              <div class="lw-head"><div class="lw-name"><img class="lw-logo" alt="" src="${STOP_SIGN}"><div class="lw-title" id="lw-title"></div></div>${c.led_clock !== false ? `<div class="lw-clockbox"><canvas id="lw-clock" width="44" height="14"></canvas></div>` : ``}</div>
              <div class="lw-labels">
                <span style="left:0">Linie</span>
                <span style="left:calc(0.7cqw + ${pct(LW_PAD + G.destX - 1.5)})">Ziel</span>
                <span style="left:calc(0.7cqw + ${pct(LW_PAD + G.cols - (G.ld ? 58 : 38))})">Abfahrt</span>
              </div>
              <div class="lw-panel"><canvas id="lw-board"></canvas></div>
            </div>
            <div class="lw-bar"></div>
          </div>
        </ha-card>`;
      this._lwClockDrawn = null;
      if (!this._lwRO && window.ResizeObserver) this._lwRO = new ResizeObserver(() => { this._lwDrawn = null; this._lwClockDrawn = null; this._lwTick(); });
      if (this._lwRO) { this._lwRO.disconnect(); this._lwRO.observe(this.querySelector("#lw-board")); }
    }
    this._updateClockDisplay();

    const filterRegex = /^(Linz\/Donau|Leonding|Linz)[,\s]+/i;
    const name = c.stop_name_override || (state.attributes.stop_name || "").replace(filterRegex, "").trim();
    const titleEl = this.querySelector("#lw-title");
    if (titleEl.textContent !== name) titleEl.textContent = name;

    const count = Math.max(1, Number(c.anzahl) || 6);
    const rows = departures.filter(d => !d.isGone).slice(0, count).map(d => {
      const infoLow = (d.infos || "").toLowerCase();
      const cancelled = !!(d.canceled || d.cancelled || infoLow.includes("fällt aus") || infoLow.includes("entfällt"));
      const segments = [{ text: d.direction, ticker: false }];
      if (cancelled) segments.push({ text: "Fahrt fällt aus!", ticker: false });
      const info = String(d.infos || "").replace(/Niederflurfahrzeug/gi, "").replace(/\s+/g, " ").replace(/^[\s+]+|[\s+]+$/g, "");
      const isNow = d.countdown === 0 && !cancelled;
      if (!isNow && info.length > 2 && !(cancelled && /^(fahrt\s*)?(fällt aus|entfällt)[!.\s]*$/i.test(info))) segments.push({ text: info, ticker: true });
      let time;
      if (cancelled) time = d.scheduled ? { n: d.scheduled, unit: "" } : { text: "" };   // Ausfall: reguläre Abfahrtszeit laut Fahrplan
      else if (isNow) time = c.led_now === "stars" ? { stars: true } : { text: "sofort" };
      else if (c.time_format === "absolute" || d.countdown >= 60) time = { n: d.scheduled || "", unit: "" };
      else time = { n: String(d.countdown), unit: "min" };
      if (!cancelled && !isNow) { const dv = this._delayValue(d); if (dv) time.delay = dv; }
      const line = String(this._getRouteName(d) || d.line || "");
      return { id: `lw|${line}|${d.direction}|${d.scheduled}`, line, segments, time, cancelled };
    });
    this._lwRows = rows; this._lwCount = count;
    this._steleAnim = this._steleAnim || new Map();
    if (!this._lwTimer) this._lwTimer = setInterval(() => this._lwTick(), 120);
    if (!this._lwClockTimer) this._lwClockLoop();
    this._lwTick();                                       // zeichnet nur, wenn sich etwas geändert hat
  }

  /* LED-Fenster oben rechts, Inhalt mittig. Wechselt (led_clock_mode "cycle", Standard):
       Uhrzeit 8 s (Doppelpunkt blinkt) -> Datum 3 s -> Temperatur am Ort der Haltestelle 3 s.
     Jede neue Anzeige scrollt von rechts herein und schiebt die alte links hinaus.
     led_clock_mode "time": nur die Uhrzeit. Temperatur = Attribut "temperature" des Haltestellen-Sensors. */
  _lwClockCells(mode, d, t, CW, PAD) {
    const p2 = (n) => String(n).padStart(2, "0");
    const parts = [];
    const digits = (str) => Array.from(str).forEach(ch => parts.push([ch, "d"]));
    if (mode === "time") { digits(p2(d.getHours())); parts.push([":", "colon"]); digits(p2(d.getMinutes())); }
    else if (mode === "date") { digits(p2(d.getDate())); parts.push([".", "dot"]); digits(p2(d.getMonth() + 1)); parts.push([".", "dot"]); }
    else {
      const v = Math.round(t * 10) / 10, txt = Math.abs(v).toFixed(1);
      if (v < 0) parts.push(["-", "minus"]);
      const [ip, fp] = txt.split(".");
      digits(ip); parts.push([",", "comma"]); digits(fp); parts.push(["°", "deg"]); parts.push(["C", "C"]);
    }
    if (this._lwG && this._lwG.ld) {
      // Linz Dot: gleiche Schrift wie die Tafel, Ziffern mit fester Breite (kein Springen der Uhr)
      const LW = { d: 9, colon: 3, dot: 3, comma: 3, minus: 7, deg: 6, C: 9 };
      const sum = parts.reduce((s2, [, k]) => s2 + LW[k], 0) - 1;
      let lx = Math.floor((CW - sum) / 2);                 // mittig im Fenster
      const lcells = [], blink = d.getSeconds() % 2 === 0;
      for (const [ch, k] of parts) {
        if (k === "d") { const g = LW_LD[ch]; this._lwText(lcells, lx + (g ? Math.floor((9 - g[0]) / 2) : 0), PAD, ch, true); }
        else if (k !== "colon" || blink) this._lwText(lcells, lx, PAD, ch, true);
        lx += LW[k];
      }
      return lcells;
    }
    const W = { d: 7, colon: 4, dot: 3, comma: 3, minus: 5, deg: 5, C: 6 };
    const total = parts.reduce((sum, [, k]) => sum + W[k], 0) - 1;
    let x = Math.floor((CW - total) / 2);               // mittig im Fenster
    const cells = [], put = (xx, yy) => cells.push([xx, PAD + yy]);
    const blinkOn = d.getSeconds() % 2 === 0;
    for (const [ch, k] of parts) {
      if (k === "d") this._lwText(cells, x, PAD, ch, true, false, true);
      else if (k === "colon") { if (blinkOn) [1, 2, 4, 5].forEach(ry => [0, 1].forEach(rx => put(x + rx, ry))); }
      else if (k === "dot") [5, 6].forEach(ry => [0, 1].forEach(rx => put(x + rx, ry)));
      else if (k === "comma") { [5, 6].forEach(ry => [0, 1].forEach(rx => put(x + rx, ry))); put(x, 7); }
      else if (k === "minus") [0, 1, 2, 3].forEach(rx => put(x + rx, 3));
      else if (k === "deg") [[1,0],[2,0],[0,1],[3,1],[0,2],[3,2],[1,3],[2,3]].forEach(([rx, ry]) => put(x + rx, ry));
      else if (k === "C") this._lwText(cells, x, PAD, "C", false, false, true);
      x += W[k];
    }
    return cells;
  }

  /* Takt des LED-Fensters: schnell nur während des Scrollens, sonst nur beim Umschalten des Doppelpunkts.
     Im Hintergrund (Tab nicht sichtbar) nur einmal pro Sekunde prüfen, ohne zu zeichnen. */
  _lwClockLoop() {
    clearTimeout(this._lwClockTimer);
    if (this._currentLayout !== "ledm") { this._lwClockTimer = null; return; }
    if (!this.isConnected) { this._lwClockTimer = null; return; }   // connectedCallback startet neu
    const delay = document.hidden ? 1000 : this._lwDrawClock(Date.now());
    this._lwClockTimer = setTimeout(() => this._lwClockLoop(), delay);
  }

  _lwDrawClock(now) {
    const toNextSecond = 1000 - (now % 1000) + 5;
    const cv = this.querySelector("#lw-clock");
    if (!cv) return 1000;
    const c = this._config;
    const st = this._hass && this._hass.states[c.entity];
    const t = st && st.attributes ? st.attributes.temperature : null;
    const hasTemp = typeof t === "number" && isFinite(t);
    const LD = !!(this._lwG && this._lwG.ld);                // Linz Dot: 13 Punkte hoch, gleiche Kastenhöhe
    const PAD = 2, CW = LD ? 68 : 44, CH = (LD ? 13 : 7) + 2 * PAD, SCROLL = 700;   // Platz für "-12,3°C", Scroll-Dauer in ms
    let cells, delay = toNextSecond;
    if (c.led_clock_mode === "time") {
      cells = this._lwClockCells("time", new Date(now), t, CW, PAD);
    } else {
      // Ablauf: [Anzeige, Dauer in ms] – die Uhrzeit steht am längsten
      const seq = hasTemp ? [["time", 8000], ["date", 3000], ["temp", 3000]] : [["time", 8000], ["date", 3000]];
      const cycle = seq.reduce((sum, [, ms]) => sum + ms, 0);
      let ph = now % cycle, i = 0;
      while (ph >= seq[i][1]) { ph -= seq[i][1]; i++; }
      const cur = this._lwClockCells(seq[i][0], new Date(now), t, CW, PAD);
      if (ph < SCROLL) {
        // "Kreisel": Datum kommt von rechts, Temperatur von unten (Datum geht nach oben),
        // die Uhrzeit kommt wieder von links (vorige Anzeige geht nach rechts hinaus) – Punkt für Punkt
        const prev = this._lwClockCells(seq[(i - 1 + seq.length) % seq.length][0], new Date(now - ph - 1), t, CW, PAD);
        const f = ph / SCROLL;
        const kind = seq[i][0];
        if (kind === "temp") {
          const sh = Math.round(f * CH);
          cells = prev.map(([x, y]) => [x, y - sh]).concat(cur.map(([x, y]) => [x, y + CH - sh]))
                      .filter(([, y]) => y >= 0 && y < CH);
        } else if (kind === "time") {
          const sh = Math.round(f * CW);
          cells = prev.map(([x, y]) => [x + sh, y]).concat(cur.map(([x, y]) => [x - CW + sh, y]))
                      .filter(([x]) => x >= 0 && x < CW);
        } else {
          const sh = Math.round(f * CW);
          cells = prev.map(([x, y]) => [x - sh, y]).concat(cur.map(([x, y]) => [x + CW - sh, y]))
                      .filter(([x]) => x >= 0 && x < CW);
        }
        delay = 33;
      } else {
        cells = cur;
        delay = Math.max(20, Math.min(toNextSecond, seq[i][1] - ph + 5));
      }
    }
    const COLOR = c.led_num_color || "#ffffff";
    const key = COLOR + "|" + (cv.clientWidth || 0) + "|" + cells.map(p => p[0] * 100 + p[1]).join(",");
    if (this._lwClockDrawn !== key) {
      this._lwClockDrawn = key;
      this._lwPaint(cv, CW, CH, [[cells, COLOR]], LD ? 1 : LW_ASPECT, !!(this._lwG && this._lwG.round));
    }
    return delay;
  }

  /* Punktmatrix zeichnen. Das Raster der unbeleuchteten Punkte wird einmal vorgezeichnet und nur noch
     als Bild eingesetzt; das Leuchten entsteht ohne teuren Weichzeichner (halbtransparenter Hof). */
  _lwPaint(cv, W, H, layers, aspect = LW_ASPECT, round = false) {
    const dpr = window.devicePixelRatio || 1, cssW = cv.clientWidth || 300;
    const cw = Math.max(W, Math.round(cssW * dpr)), ch = Math.round(cw * H * aspect / W);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    const ctx = cv.getContext("2d"), dx = cw / W, dy = dx * aspect;
    const gridKey = cw + "x" + ch + "|" + W + "x" + H + (round ? "r" : "");
    const dot = round                                   // runde oder eckige Punkte
      ? (c, x, y, f) => { const r = Math.min(dx, dy) * f / 2; c.moveTo(x * dx + dx / 2 + r, y * dy + dy / 2); c.arc(x * dx + dx / 2, y * dy + dy / 2, r, 0, Math.PI * 2); }
      : (c, x, y, f) => c.rect(x * dx + dx * (1 - f) / 2, y * dy + dy * (1 - f) / 2, dx * f, dy * f);
    if (!cv._lwGrid || cv._lwGridKey !== gridKey) {
      const g = document.createElement("canvas");
      g.width = cw; g.height = ch;
      const gc = g.getContext("2d");
      gc.fillStyle = "#161616"; gc.fillRect(0, 0, cw, ch);
      gc.beginPath();
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) dot(gc, x, y, round ? 0.78 : 0.7);
      gc.fillStyle = "#2a2a2a"; gc.fill();
      cv._lwGrid = g; cv._lwGridKey = gridKey;
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(cv._lwGrid, 0, 0);
    for (const [list, color] of layers) {
      if (!list.length) continue;
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.22;                          // Leuchthof
      ctx.beginPath();
      for (const [x, y] of list) dot(ctx, x, y, 1.5);
      ctx.fill();
      ctx.globalAlpha = 1;                             // leuchtender Punkt
      ctx.beginPath();
      for (const [x, y] of list) dot(ctx, x, y, round ? 0.92 : 0.8);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* Abweichung bei "Linz Dot": kräftige Ziffern 7x10 (Striche 2 Punkte) – etwas kleiner als die Minuten (13 Punkte),
     im selben kräftigen Stil, unten bündig. Liefert die Breite. */
  _lwDelayLD(list, x, y, str) {
    let cx = x;
    for (const ch of Array.from(str)) {
      const g = LW_DLY[ch];
      if (!g) continue;
      const w = g[0];
      if (list) for (let ry = 0; ry < 10; ry++) { const bits = g[ry + 1]; if (bits) for (let rx = 0; rx < w; rx++) if (bits & (1 << (w - 1 - rx))) list.push([cx + rx, y + ry]); }
      cx += w;
    }
    return cx - x - 1;
  }

  /* Abweichung in kleiner 3x5-Schrift: Zahl und Vorzeichen in der Farbe (Liste "list"),
     Klammern in der Farbe der Abfahrt ("bracketList"). Liefert die Breite. list = null: nur messen. */
  _lwTiny(list, x, y, str, bracketList) {
    let cx = x;
    for (const ch of Array.from(str)) {
      const g = LW_TINY[ch];
      if (!g) continue;
      const target = (ch === "(" || ch === ")") ? bracketList : list;
      if (target) g.forEach((row, ry) => { for (let rx = 0; rx < row.length; rx++) if (row[rx] === "#") target.push([cx + rx, y + ry]); });
      cx += g[0].length + 1;
    }
    return cx - x - 1;
  }

  /* Text als Punkte eintragen (fett = Ziffern 6x7, sonst dünne 5x7-Schrift); liefert die Breite.
     mono = true: jedes Zeichen (auch Leerzeichen) 6 Punkte breit – für die Laufschrift. */
  _lwText(cells, x, y, str, bold, mono = false, classic = false) {
    let cx = x;
    if (!classic && this._lwG && this._lwG.ld) {
      // Linz Dot: proportionale Breiten; mono (Laufschrift) = feste Zellbreite 9
      for (const ch of Array.from(str)) {
        let g = LW_LD[ch] || LW_LD[ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "")];
        if (!g) { cx += mono ? 9 : 4; continue; }
        const w = g[0];
        for (let ry = 0; ry < 13; ry++) { const bits = g[ry + 1]; if (bits) for (let rx = 0; rx < w; rx++) if (bits & (1 << (w - 1 - rx))) cells.push([cx + rx, y + ry]); }
        cx += mono ? 9 : w;
      }
      return cx - x;
    }
    for (const ch of Array.from(str)) {
      if (bold && LW_BOLD[ch]) {
        LW_BOLD[ch].forEach((r, ry) => { for (let rx = 0; rx < r.length; rx++) if (r[rx] === "#") cells.push([cx + rx, y + ry]); });
        cx += 7; continue;
      }
      if (ch === " ") { cx += mono ? 6 : 4; continue; }
      const g = LW_THIN[ch] || LW_THIN[ch.normalize("NFD").replace(/[̀-ͯ]/g, "")] || LW_THIN[ch.toUpperCase()];
      if (!g) { cx += 6; continue; }
      g.forEach((bits, ry) => { for (let rx = 0; rx < 5; rx++) if (bits & (16 >> rx)) cells.push([cx + rx, y + ry]); });
      cx += 6;
    }
    return cx - x;
  }

  /* Takt für Laufschrift und Sterne. Zuerst wird nur der Inhalt jeder Zeile als Text verglichen –
     die Punkte werden erst berechnet und gezeichnet, wenn sich wirklich etwas geändert hat. */
  _lwTick() {
    if (this._currentLayout !== "ledm" || !this._lwRows) {
      if (this._lwTimer) { clearInterval(this._lwTimer); this._lwTimer = null; }
      return;
    }
    if (document.hidden) return;
    const cv = this.querySelector("#lw-board");
    if (!cv) return;
    const LED = this._config.led_color || "#FF9900";
    const NUM = this._config.led_num_color || "#ffffff";
    const RED = this._config.led_cancel_color || "#ff3b30";
    const now = Date.now();
    const starLeft = Math.floor(now / 1000) % 2 === 0;   // Sterne wechseln jede Sekunde
    const measure = (str, bold) => this._lwText([], 0, 0, str, bold);
    if (!this._lwMeasure) this._lwMeasure = new Map();
    const G = this._lwG || this._lwGeo();
    const width = (str, bold) => {                       // Breiten zwischenspeichern
      const k = (G.ld ? "L" : "") + (bold ? "b" : "t") + str;
      let w = this._lwMeasure.get(k);
      if (w === undefined) { w = measure(str, bold); this._lwMeasure.set(k, w); }
      return w;
    };
    // 1. Inhalt jeder Zeile bestimmen (billig)
    let hasTicker = false;
    const plan = this._lwRows.map((r) => {
      let right;
      if (r.time.stars) right = 14;
      else if (r.time.text !== undefined) right = width(r.time.text, false);
      else right = width(r.time.n, true) + (r.time.unit ? width(r.time.unit, false) + 2 : 0);
      // Abweichung vom Fahrplan vor der Abfahrt: "(+4)" rot, "(-2)" blau
      const dTxt = r.time.delay ? `${r.time.delay > 0 ? "+" : "-"}${Math.abs(r.time.delay)}` : "";   // ohne Klammern
      if (dTxt) right += (G.ld ? this._lwDelayLD(null, 0, 0, dTxt) + 4 : this._lwTiny(null, 0, 0, dTxt) + 3);
      // Warndreieck nur, solange der Hinweis bzw. "Fahrt fällt aus!" angezeigt wird – nicht beim Ziel.
      // Platz dafür wird in solchen Zeilen immer freigehalten, damit das Ziel nicht springt.
      const canWarn = r.cancelled || r.segments.some(sg => sg.ticker);
      const fw = Math.max(4, Math.floor((G.cols - G.destX - (canWarn ? G.warnW : 0) - right - 2) / G.unit));
      const fieldPx = G.cols - G.destX - (canWarn ? G.warnW : 0) - right - (G.ld ? 8 : 5);   // Abstand zur Abfahrtszeit
      const field = this._steleField(r, fw, now, { field: fieldPx, textW: (t) => width(t, false), speed: G.ld ? 30 : 20 });
      if (field.ticker) hasTicker = true;
      const anim = this._steleAnim && this._steleAnim.get(r.id);
      const warn = canWarn && !!anim && anim.seg > 0;          // Segment 0 = Ziel
      return { r, right, field, fieldPx, warn, dTxt, star: r.time.stars ? starLeft : null };
    });
    const key = LED + NUM + RED + "|" + (cv.clientWidth || 0) + "|" + this._lwCount + "|" +
      plan.map(p => [p.r.line, p.r.cancelled ? 1 : 0, p.warn ? 1 : 0, JSON.stringify(p.r.time), p.star, p.field.ticker ? 1 : 0, p.field.text].join("¦")).join("\n");
    this._lwHasTicker = hasTicker;
    if (hasTicker && !this._lwRaf) this._lwRaf = requestAnimationFrame((ts) => this._lwFrame(ts));
    if (this._lwDrawn === key) { this._lwCompose(cv, plan); return; }
    this._lwDrawn = key;
    const tickers = [];
    // 2. Punkte berechnen
    const W = G.cols + 2 * LW_PAD, H = this._lwCount * (G.rowH + G.gap) - G.gap + 2 * LW_PAD;
    const cells = [], nums = [], reds = [];              // Ziel (LED-Farbe) / Linie + Abfahrt (eigene Farbe) / Ausfall (rot)
    const lates = [], earlies = [];                      // Verspätung (rot) / Verfrühung (blau)
    // Keine Abfahrten vom Sensor: Hinweis in den letzten beiden Zeilen (weiß / LED-Farbe), mittig
    if (!plan.length) {
      const msgs = [["Keine Echtzeitdaten vorhanden!", nums], ["Betrieb laut Fahrplanaushang!", cells]];
      const lines = this._lwCount >= 2 ? msgs : msgs.slice(1);
      lines.forEach(([txt, list], k) => {
        const row = this._lwCount - lines.length + k;
        this._lwText(list, LW_PAD + Math.max(0, Math.floor((G.cols - width(txt, false)) / 2)), LW_PAD + row * (G.rowH + G.gap), txt, false);
      });
    }
    plan.forEach(({ r, right, field, warn, dTxt }, i) => {
      const oy = LW_PAD + i * (G.rowH + G.gap), ox = LW_PAD;
      // Ausfall: ganze Zeile rot (nicht durchgestrichen)
      const numL = r.cancelled ? reds : nums, destL = r.cancelled ? reds : cells;
      // Linie: Ziffern fett rechtsbündig, Zusatz (a, s, *) dünn dahinter
      const m = /^(\d+|N\d+)(.*)$/.exec(r.line) || [null, r.line, ""];
      this._lwText(numL, ox + G.lineR - width(m[1], true), oy, m[1], true);
      if (m[2]) this._lwText(numL, ox + G.lineR + G.sufGap, oy, m[2], false);
      // Abfahrt rechts: "sofort" / zwei abwechselnd blinkende Sterne / fette Minuten + "min" / Uhrzeit
      if (r.time.stars) {
        this._lwText(nums, ox + G.cols - (starLeft ? G.starA : G.starB), oy, "*", false);   // eng nebeneinander
      } else if (r.time.text !== undefined) {
        this._lwText(numL, ox + G.cols - right, oy, r.time.text, false);
      } else {
        const wu = r.time.unit ? width(r.time.unit, false) + 2 : 0;
        let tx = ox + G.cols - right;
        if (dTxt) tx += G.ld
          ? this._lwDelayLD(r.time.delay > 0 ? lates : earlies, tx, oy + 3, dTxt) + 4             // Linz Dot: kräftige Ziffern 10 Punkte hoch, unten bündig
          : this._lwTiny(r.time.delay > 0 ? lates : earlies, tx, oy + G.tinyY, dTxt, numL) + 3;   // klein, unten bündig
        this._lwText(numL, tx, oy, r.time.n, true);
        if (r.time.unit) this._lwText(numL, ox + G.cols - wu + 2, oy, r.time.unit, false);
      }
      // Warndreieck (Ausfall: rot wie die Zeile, Hinweis: Farbe des Ziels)
      let dx0 = ox + G.destX;
      if (warn) {
        if (G.ld) this._lwText(destL, dx0, oy, "⚠", false);   // Warndreieck mit Rufzeichen aus der Schrift
        else LW_WARN.forEach((row, ry) => { for (let rx = 0; rx < row.length; rx++) if (row[rx] === "#") destL.push([dx0 + rx, oy + G.warnY + ry]); });
        dx0 += G.warnW;
      }
      // Ziel; Laufschrift (Hinweise) kommt ganz rechts herein: führende Leerzeichen volle Zeichenbreite
      const txt = field.text.replace(/\s+$/, "");
      const limit = ox + G.cols - right - 2, part = [];
      let left = -1e9, lim = limit;
      if (field.ticker && field.px !== undefined) {
        // Laufschrift: wird einmal als eigener Streifen gezeichnet und pro Bild nur verschoben (siehe unten)
        const sc = [];
        const tw = this._lwText(sc, 1, 1, txt.trimStart(), false);
        tickers.push({ cells: sc, tw, color: r.cancelled ? RED : LED, left: dx0 + (warn ? 2 : 0), lim: dx0 + plan[i].fieldPx, oy, i });   // kleiner Abstand zum Warndreieck
      } else if (field.ticker) {
        const lead = txt.length - txt.trimStart().length;
        this._lwText(part, dx0 + lead * G.unit, oy, txt.trimStart(), false, !G.ld);
      } else {
        this._lwText(part, dx0, oy, txt, false);
      }
      for (const p of part) if (p[0] < lim && p[0] >= left) destL.push(p);
    });
    // 3. Zeichnen: feste Tafel einmal, als Bild merken; Laufschriften als Streifen vorbereiten
    this._lwPaint(cv, W, H, [[cells, LED], [nums, NUM], [reds, RED], [lates, "#ff5252"], [earlies, "#4da3ff"]], G.aspect, !!G.round);
    this._lwTickers = null; this._lwComposed = null;
    if (tickers.length) {
      const base = this._lwBase || (this._lwBase = document.createElement("canvas"));
      if (base.width !== cv.width || base.height !== cv.height) { base.width = cv.width; base.height = cv.height; }
      const bc = base.getContext("2d"); bc.clearRect(0, 0, base.width, base.height); bc.drawImage(cv, 0, 0);
      const dx = cv.width / W, dy = dx * G.aspect, CH = Math.max(64, Math.floor(4000 / dx));   // Streifen in Stücken (Canvas-Grenze)
      tickers.forEach(t => {
        t.chunks = [];
        for (let st = 0; st < t.tw + 2; st += CH) {
          const part = t.cells.filter(([x]) => x >= st - 1 && x < st + CH + 1).map(([x, y]) => [x - st + 1, y]);
          const c = document.createElement("canvas");
          c.width = Math.ceil((CH + 2) * dx); c.height = Math.ceil((G.rowH + 2) * dy);
          this._lwDots(c.getContext("2d"), part, t.color, dx, dy, !!G.round);
          t.chunks.push({ c, st });
        }
      });
      this._lwTickers = { list: tickers, dx, dy };
      this._lwCompose(cv, plan);
    }
  }

  /* Bildtakt der Laufschrift: an die Bildwiederholung des Geräts gekoppelt (gleichmäßige Schritte) */
  _lwFrame(ts) {
    this._lwRaf = null;
    if (ts !== undefined) {                             // Bildrate schätzen (gleitender Mittelwert)
      const dt = this._lwLastTs ? ts - this._lwLastTs : 0;
      this._lwLastTs = ts;
      if (dt > 4 && dt < 100) this._lwFrameMs = this._lwFrameMs ? this._lwFrameMs * 0.95 + dt * 0.05 : dt;
      this._lwFrameNo = (this._lwFrameNo || 0) + 1;
    }
    if (!this.isConnected || this._currentLayout !== "ledm" || !this._lwHasTicker || document.hidden) return;
    this._lwTick();
    if (!this._lwRaf) this._lwRaf = requestAnimationFrame((ts) => this._lwFrame(ts));
  }

  /* Laufschriften auf die gemerkte Tafel setzen – pro Bild nur ein paar drawImage, kein Neuzeichnen der Punkte */
  _lwCompose(cv, plan) {
    const T = this._lwTickers;
    if (!T || !this._lwBase) return;
    // Gleichmäßige Schritte: höchstens 1 Punkt alle N Bilder (N aus Bildrate und Tempo), Uhrzeit nur als Richtwert
    const stepMs = 1000 / (this._lwG && this._lwG.ld ? 30 : 20);
    const nStep = Math.max(1, Math.round(stepMs / (this._lwFrameMs || 16.7)));
    const fno = this._lwFrameNo || 0;
    if (!this._lwShown) this._lwShown = new Map();
    for (const t of T.list) {
      const p = plan[t.i];
      if (!p || p.field.px === undefined) continue;
      const k = t.i + "|" + p.field.text, target = p.field.px;
      let st = this._lwShown.get(t.i);
      if (!st || st.k !== k || Math.abs(target - st.px) > 3) { st = { k, px: target, f: fno }; this._lwShown.set(t.i, st); }
      else if (st.px < target && fno - st.f >= nStep) { st.px++; st.f = fno; }
      t.px = st.px;
    }
    const sig = T.list.map(t => t.px).join(",");
    if (this._lwComposed === sig) return;
    this._lwComposed = sig;
    const ctx = cv.getContext("2d"), { dx, dy } = T, G = this._lwG;
    ctx.globalAlpha = 1;
    ctx.drawImage(this._lwBase, 0, 0);
    for (const t of T.list) {
      if (t.px === undefined) continue;
      const x0 = t.lim - t.px;                          // Textanfang in Punkten
      ctx.save();
      ctx.beginPath();
      ctx.rect(t.left * dx, (t.oy - 0.5) * dy, (t.lim - t.left) * dx, (G.rowH + 1) * dy);
      ctx.clip();
      for (const ch of t.chunks) {
        const a = x0 + ch.st - 1;                       // linker Rand des Stücks (Punkte, inkl. 1 Punkt Rand)
        if (a > t.lim || a + ch.c.width / dx < t.left) continue;
        ctx.drawImage(ch.c, Math.round(a * dx), Math.round((t.oy - 1) * dy));
      }
      ctx.restore();
    }
  }

  /* Leuchtende Punkte (mit Hof) auf einen Kontext zeichnen */
  _lwDots(ctx, list, color, dx, dy, round) {
    if (!list.length) return;
    const dot = round
      ? (x, y, f) => { const r = Math.min(dx, dy) * f / 2; ctx.moveTo(x * dx + dx / 2 + r, y * dy + dy / 2); ctx.arc(x * dx + dx / 2, y * dy + dy / 2, r, 0, Math.PI * 2); }
      : (x, y, f) => ctx.rect(x * dx + dx * (1 - f) / 2, y * dy + dy * (1 - f) / 2, dx * f, dy * f);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.22; ctx.beginPath(); for (const [x, y] of list) dot(x, y, 1.5); ctx.fill();
    ctx.globalAlpha = 1;    ctx.beginPath(); for (const [x, y] of list) dot(x, y, round ? 0.92 : 0.8); ctx.fill();
  }

  /* Eine LED-Zeile zeichnen: 24 Felder mit je 8 x 16 LED-Plättchen, 8x16-LED-Schrift */
  _drawSteleRow(cv, text, LED, strike = []) {
    const PX = STELE_CELL_W, PY = STELE_CELL_H, W = STELE_COLS * PX, H = PY;
    const OX = STELE_CELL_GAP / 2, OY = STELE_CELL_GAP / 2;   // Plättchen-Matrix im Feld

    const m = /^#?([0-9a-f]{6})$/i.exec(String(LED).trim());
    let cellColor = "#132016";
    if (m) {
      const n = parseInt(m[1], 16), mix = (c, bg) => Math.round(bg + (c - bg) * 0.10);
      cellColor = `rgb(${mix(n >> 16 & 255, 11)},${mix(n >> 8 & 255, 14)},${mix(n & 255, 12)})`;
    }

    const dpr = window.devicePixelRatio || 1;
    const cssW = cv.clientWidth || 300;
    const cw = Math.max(W, Math.round(cssW * dpr)), ch = Math.round(cw * H * STELE_DOT_ASPECT / W);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    const ctx = cv.getContext("2d");
    const dot = cw / W, dotY = dot * STELE_DOT_ASPECT;
    const look = STELE_LOOK;

    // Hintergrund + dunkle Felder (alle gleich groß)
    ctx.fillStyle = "#0b0e0c";
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = cellColor;
    const pm = STELE_PANEL;
    for (let i = 0; i < STELE_COLS; i++) {
      ctx.fillRect((i * PX + OX - pm) * dot, (OY - pm) * dotY, (STELE_PIX_W + 2 * pm) * dot, (STELE_PIX_H + 2 * pm) * dotY);
    }

    const plate = (x, y, f) => {
      const gx = dot * (1 - f) / 2, gy = dotY * (1 - f) / 2;
      ctx.rect(x * dot + gx, y * dotY + gy, dot - 2 * gx, dotY - 2 * gy);
    };

    // unbeleuchtete Plättchen ganz leicht sichtbar
    if (look.grid > 0) {
      ctx.beginPath();
      for (let i = 0; i < STELE_COLS; i++)
        for (let r = 0; r < STELE_PIX_H; r++) for (let c = 0; c < STELE_PIX_W; c++) plate(i * PX + OX + c, OY + r, look.gridFill);
      ctx.fillStyle = LED;
      ctx.globalAlpha = look.grid;
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // leuchtende Plättchen
    ctx.beginPath();
    Array.from(text).slice(0, STELE_COLS).forEach((c, i) => {
      let g = STELE_FONT[c];
      if (!g) {
        const plain = c.normalize("NFD").replace(/[\u0300-\u036f]/g, "");   // é -> e usw.
        g = STELE_FONT[plain] || STELE_FONT[plain.toUpperCase()] || null;
      }
      if (!g) return;
      for (let r = 0; r < STELE_PIX_H; r++) {
        const bits = g[r];
        if (!bits) continue;
        for (let col = 0; col < STELE_PIX_W; col++) if (bits & (128 >> col)) plate(i * PX + OX + col, OY + r, look.fill);
      }
    });
    // Durchstreichen (Ausfall): waagrechte Linie (2 Plättchen) in Höhe der Zeichenmitte, über das ganze Feld
    for (const [from, to] of strike) {
      for (let i = from; i < to; i++)
        for (let dy = 0; dy < 2; dy++) for (let c = 0; c < STELE_PIX_W; c++) plate(i * PX + OX + c, OY + STELE_STRIKE_ROW + dy, look.fill);
    }
    ctx.fillStyle = LED;
    ctx.shadowColor = LED;
    ctx.shadowBlur = dot * (look.glow ?? 1.2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  getCardSize() {
    if (this._config.layout === "stele" && this._config.stele_compact) return Math.max(1, Math.ceil((this._config.anzahl || 1) / 2));
    return (this._config.anzahl || 7) + 1;
  }
}

if (!customElements.get("linz-monitor-combined")) {
  customElements.define("linz-monitor-combined", LinzMonitorCombined);
}

window.customCards = window.customCards || [];
if (!window.customCards.some(c => c.type === "linz-monitor-combined")) window.customCards.push({
  type: "linz-monitor-combined",
  name: "Abfahrtsmonitor Linz",
  description: "Maxi, Midi, Mini, LED Wall und Haltestellen-Säule in einer Karte.",
  preview: true
});

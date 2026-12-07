/**
 * Google Apps Script backend - Sistema Jestaun Dadus Estudante
 * Sheet columns: Nu | NRE | Naran | Sexu | Observasaun
 *
 * Deploy as Web App, execute as: Me, access: Anyone.
 * Admin authentication is checked server-side. Do not put the admin password in HTML/JS.
 */
const SPREADSHEET_ID = "14Qs7wbGJZgJV_eqLNZpWYAFuNYryNK4vO1-xHiqrU_c";
const SHEET_NAME = "dei"; // Troka se naran tab Google Sheets la'ós Sheet1.
const HEADERS = ["Nu", "NRE", "Naran", "Sexu", "Observasaun"];
const TOKEN_TTL_SECONDS = 21600; // 6 oras

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    let result;
    switch (body.action) {
      case "publicList": result = { students: readStudents_() }; break;
      case "login": result = login_(body.password); break;
      case "logout": result = logout_(body.token); break;
      case "addStudent": requireAdmin_(body.token); addStudent_(body.student); result = { message: "OK" }; break;
      case "updateStudent": requireAdmin_(body.token); updateStudent_(body.originalNre, body.student); result = { message: "OK" }; break;
      case "deleteStudent": requireAdmin_(body.token); deleteStudent_(body.nre); result = { message: "OK" }; break;
      default: throw new Error("Aksaun la rekonhese.");
    }
    return json_({ ok: true, ...result });
  } catch (err) {
    return json_({ ok: false, error: err.message || "Erru internu." });
  }
}

function doGet() {
  return ContentService.createTextOutput("Sistema Jestaun Dadus Estudante API. Uza POST request.")
    .setMimeType(ContentService.MimeType.TEXT);
}

function sheet_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) sh = ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) sh.appendRow(HEADERS);
  return sh;
}

function readStudents_() {
  const sh = sheet_();
  const values = sh.getDataRange().getValues();
  if (values.length < 2) return [];
  return values.slice(1).filter(r => r[1] !== "").map(r => ({
    nre: String(r[1]), naran: String(r[2]), sexu: String(r[3]), observasaun: String(r[4])
  }));
}

function login_(password) {
  const expected = PropertiesService.getScriptProperties().getProperty("ADMIN_PASSWORD");
  if (!expected) throw new Error("Password seidauk konfiguradu iha Script Properties.");
  if (!password || String(password) !== expected) throw new Error("Password sala.");
  const token = Utilities.getUuid() + Utilities.getUuid();
  CacheService.getScriptCache().put("admin_" + token, "1", TOKEN_TTL_SECONDS);
  return { token: token };
}

function requireAdmin_(token) {
  if (!token || CacheService.getScriptCache().get("admin_" + token) !== "1") {
    throw new Error("Sesaun remata ka la autorizadu. Halo login fali.");
  }
}

function logout_(token) {
  if (token) CacheService.getScriptCache().remove("admin_" + token);
  return { message: "OK" };
}

function validateStudent_(s) {
  if (!s || !String(s.nre || "").trim() || !String(s.naran || "").trim()) {
    throw new Error("NRE no Naran tenke kompletu.");
  }
  if (!["Mane", "Feto"].includes(s.sexu)) throw new Error("Sexu la válidu.");
  if (!["Ativu", "Pendente", "Inativu"].includes(s.observasaun)) throw new Error("Observasaun la válidu.");
}

function addStudent_(s) {
  validateStudent_(s);
  const sh = sheet_();
  const rows = sh.getDataRange().getValues();
  if (rows.slice(1).some(r => String(r[1]).toLowerCase() === String(s.nre).trim().toLowerCase())) {
    throw new Error("NRE ne'e iha ona.");
  }
  sh.appendRow([sh.getLastRow(), String(s.nre).trim(), String(s.naran).trim(), s.sexu, s.observasaun]);
}

function updateStudent_(originalNre, s) {
  validateStudent_(s);
  const sh = sheet_(), rows = sh.getDataRange().getValues();
  const oldIndex = rows.findIndex((r, i) => i > 0 && String(r[1]) === String(originalNre));
  if (oldIndex < 1) throw new Error("Dadus estudante la hetan.");
  const duplicate = rows.some((r, i) => i > 0 && i !== oldIndex && String(r[1]).toLowerCase() === String(s.nre).trim().toLowerCase());
  if (duplicate) throw new Error("NRE ne'e uza ona husi estudante seluk.");
  sh.getRange(oldIndex + 1, 2, 1, 4).setValues([[String(s.nre).trim(), String(s.naran).trim(), s.sexu, s.observasaun]]);
}

function deleteStudent_(nre) {
  const sh = sheet_(), rows = sh.getDataRange().getValues();
  const index = rows.findIndex((r, i) => i > 0 && String(r[1]) === String(nre));
  if (index < 1) throw new Error("Dadus estudante la hetan.");
  sh.deleteRow(index + 1);
  // Re-numera koluna Nu
  const last = sh.getLastRow();
  if (last > 1) sh.getRange(2, 1, last - 1, 1).setValues(Array.from({length:last-1}, (_,i)=>[i+1]));
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Run ida-ne'e manualmente atu kria header no dadus amostra (se sheet mamuk de'it). */
function setupSampleData() {
  const sh = sheet_();
  if (sh.getLastRow() > 1) return;
  sh.clear();
  sh.appendRow(HEADERS);
  const sample = [
    [1,"NRE001","João da Costa","Mane","Ativu"],
    [2,"NRE002","Maria Soares","Feto","Ativu"],
    [3,"NRE003","Pedro Guterres","Mane","Pendente"],
    [4,"NRE004","Ana da Silva","Feto","Ativu"],
    [5,"NRE005","José Freitas","Mane","Ativu"],
    [6,"NRE006","Lucia Martins","Feto","Pendente"],
    [7,"NRE007","Manuel Belo","Mane","Ativu"],
    [8,"NRE008","Isabel Pereira","Feto","Ativu"],
    [9,"NRE009","António Lopes","Mane","Inativu"],
    [10,"NRE010","Catarina Gomes","Feto","Ativu"]
  ];
  sh.getRange(2,1,sample.length,HEADERS.length).setValues(sample);
}

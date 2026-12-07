(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ZEGNAY_CATALOG = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const ACTIONS = [
    { id: "accident", points: 1, text: "Przypadkowe nieumyślne podpierdolenie;" },
    { id: "almost", points: 5, text: "Niby nieumyślne podpierdolenie;" },
    { id: "private", points: 10, text: "Zwykła podpierdolka w cztery oczy z przełożonym bez świadków;" },
    { id: "self", points: 20, text: "Anonimowy donos na samego siebie, mimo, iż nie jest się winnym, byle zaistnieć;" },
    { id: "witnesses", points: 30, text: "Podpierdolenie w obecności świadków;" },
    { id: "selfPrivate", points: 40, text: "Samopodpierdolka w cztery oczy z przełożonym;" },
    { id: "selfPublic", points: 50, text: "Samopodpierdolka przy świadkach;" },
    { id: "accusedPrivate", points: 60, text: "Podpierdolenie do przełożonego w obecności podpierdalanego bez innych świadków;" },
    { id: "accusedPublic", points: 70, text: "Podpierdolenie w obecności podpierdalanego przy większej ilości świadków;" },
    { id: "innocent", points: 80, text: "Podpierdolenie w obecności podpierdalanego, pomimo, iż ten nie jest winny;" },
    { id: "youDidIt", points: 90, text: "Podpierdolenie w obecności podpierdalanego, pomimo, iż ten nie jest winny a czynu tego dokonał sam podpierdalający;" },
    { id: "masterpiece", points: 100, text: "Podpierdalanie w obecności podpierdalanego, pomimo, iż ten nie jest niewinny a czynu tego dokonał sam podpierdalający na spółkę z przełożonym, do którego się podpierdala i wmówienie podpierdalanemu jego winy." },
  ];

  const BONUSES = [
    { id: "friend", points: 10, text: "* podpierdolenie najlepszego kumpla - dodatkowo 10 PKT;" },
    { id: "before", points: 20, text: "** podpierdolenie zanim czyn zostanie dokonany - dodatkowo 20 PKT;" },
    { id: "vodka", points: 25, text: "*** dodatkowo 25 PKT - kiedy dzień wcześniej piło się z podpierdalanym jego wódkę, w jego domu" },
  ];

  function fold(value) {
    return String(value || "").replace(/\s+/g, " ").trim().toLocaleLowerCase("pl");
  }

  function cleanName(value, max) {
    const name = String(value || "").replace(/\s+/g, " ").trim();
    const limit = max || 40;
    if (!name) return { error: "Podaj nazwę." };
    if (name.length > limit) return { error: `Najwyżej ${limit} znaków.` };
    return { name };
  }

  function sameName(a, b) {
    const left = fold(a);
    return left !== "" && left === fold(b);
  }

  function quote(actionId, bonusIds) {
    const action = ACTIONS.find((item) => item.id === actionId);
    if (!action) return null;
    const seen = new Set();
    const bonuses = [];
    for (const id of Array.isArray(bonusIds) ? bonusIds : []) {
      if (seen.has(id) || !BONUSES.some((bonus) => bonus.id === id)) continue;
      seen.add(id);
      bonuses.push(id);
    }
    const points = bonuses.reduce((sum, id) => sum + BONUSES.find((bonus) => bonus.id === id).points, action.points);
    return { actionId: action.id, bonuses, points };
  }

  return { ACTIONS, BONUSES, fold, cleanName, sameName, quote };
});

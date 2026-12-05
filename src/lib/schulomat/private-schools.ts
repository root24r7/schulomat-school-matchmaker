function normalized(value: string | null | undefined) {
  return (value ?? "").trim().toLocaleLowerCase("de").normalize("NFKD").replace(/\p{M}/gu, "").replace(/traeger/g, "trager").replace(/ergaenzungsschule/g, "erganzungsschule");
}

/** Only explicit ownership labels count; pedagogy and free learning are not ownership. */
function privateLabel(value: string | null | undefined) {
  const text = normalized(value)
    .replace(/\b(?:keine?|nicht)\s+(?:private?[nrs]?\s+schule|privatschule|privat)\b/g, "")
    .replace(/\b(?:keine?|nicht)\s+(?:in\s+)?freie[rnms]?\s+tragerschaft\b/g, "");
  return /\bprivatschul\p{L}*\b|\bprivatgymnasi\p{L}*\b|\bprivate[rnms]?\s+(?:grundschule|gymnasium|oberschule|gemeinschaftsschule|gesamtschule|realschule|hauptschule|schule|schultrager)\b|\bfreie[rnms]?\s+(?:schule|waldorfschule|gymnasium|tragerschaft|schultrager)\b|\b(?:ersatzschule|erganzungsschule)\b/u.test(text);
}

export function privateCsvFlag(value: string | null | undefined) {
  const text = normalized(value);
  return ["ja", "true", "yes", "1", "x", "privat", "private", "frei", "freie", "kirchlich", "katholisch", "evangelisch"].includes(text) ||
    /^(?:kirchlich|katholisch|evangelisch)[ernms]?(?:\s+tragerschaft)?$/.test(text) || privateLabel(value);
}

export function isPrivateSchool(school: {
  private?: boolean | undefined;
  type?: string | undefined;
  name?: string | undefined;
  special?: string | undefined;
  traegerschaft?: string | undefined;
}) {
  return school.private === true || privateLabel(school.type) || privateLabel(school.name) ||
    privateLabel(school.special) || privateCsvFlag(school.traegerschaft);
}
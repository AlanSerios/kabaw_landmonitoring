/** Key-free KABAW guide answers. Field readings are read locally in the browser. */
export function pickDemoAnswer(prompt: string, context = "", language: "en" | "tl" = "en") {
  const question = prompt.toLowerCase();
  const isTagalog = language === "tl";
  const scanSummary = context
    ? `Current KABAW scan:\n${context}\n\n`
    : isTagalog
      ? "Pumili muna ng lokasyon at patakbuhin ang scan para makita ang kasalukuyang readings.\n\n"
      : "Select a location and run a scan to see current readings.\n\n";

  if (/\bndvi\b/.test(question)) {
    return isTagalog
      ? "Ang NDVI ay indikasyon ng pagiging luntian ng mga halaman batay sa satellite reflectance. Hindi ito diagnosis ng sakit o sukat ng ani. Ihambing ito sa aktuwal na tanim at tiyaking tingnan ang petsa ng satellite data."
      : "NDVI is a satellite indicator of vegetation greenness. It is not a disease diagnosis or a yield measurement. Compare it with the crop you can see and check the satellite observation date.";
  }

  if (/\bndwi\b|water|tubig|moisture|soil/.test(question)) {
    return isTagalog
      ? "Gumagamit ang KABAW ng NDWI na nakabatay sa green at near-infrared bands bilang indikasyon ng surface water. Hindi ito direktang sukat ng moisture sa lupa at hindi nito matutukoy kung may sakit ang halaman."
      : "KABAW uses an NDWI formulation based on green and near-infrared bands as a surface-water indicator. It does not directly measure soil moisture or diagnose plant disease.";
  }

  if (/forecast|official warning|advisory|weather warning|pagtaya|babala/.test(question)) {
    return isTagalog
      ? "Magkakaiba ang mga ito. Ang forecast ay pagtataya ng posibleng panahon. Ang opisyal na advisory ay inilalabas ng ahensiya gaya ng PAGASA. Ang satellite reading naman ay obserbasyon mula sa petsang nakasaad, hindi babala o forecast. Tingnan ang pinakabagong PAGASA advisory bago magdesisyon."
      : "They are different. A forecast estimates possible weather. An official advisory is issued by an agency such as PAGASA. A satellite reading is an observation from its stated date, not a forecast or warning. Check the latest PAGASA advisory before making weather-related decisions.";
  }

  if (/plant|farm|planting date|when should|crop selection|crop choice|pagtanim/.test(question)) {
    return isTagalog
      ? "Hindi pa nagbibigay ang KABAW ng tiyak na petsa ng pagtatanim o crop-specific na prediction. Dapat pagsamahin ang crop at growth stage, lokal na kalendaryo, forecast, at sariling obserbasyon sa bukid. Ipinapakita lamang ng app ang datos na available at ang petsa nito."
      : "KABAW does not currently give a planting date or a crop-specific prediction. A sound decision would need the crop and growth stage, a local crop calendar, weather forecasts, and your own field observations. The app should show only the information available and its date.";
  }

  if (/disease|mold|mould|plide|chemical|spray|pesticide|gamot|sakit|fungus/.test(question)) {
    return isTagalog
      ? "Hindi kayang mag-diagnose ng sakit ng halaman o magrekomenda ng kemikal ang KABAW. Hindi matutukoy ng NDVI ang sanhi ng pagbabago sa halaman. Para sa diagnosis o paggamit ng kemikal, kumonsulta sa kwalipikadong agricultural technician at sundin ang label at lokal na gabay."
      : "KABAW cannot diagnose plant disease or prescribe chemicals. NDVI cannot identify the cause of a change in vegetation. For diagnosis or chemical-use decisions, consult a qualified agricultural technician and follow product labels and local guidance.";
  }

  if (/my reading|latest.*reading|satellite reading|latest scan|current reading|this area|selected area|scan|what do you see|my field/.test(question)) {
    return isTagalog
      ? `${scanSummary}Ang mga index ay pangkalahatang obserbasyon sa lugar at sa petsa ng data. Ihambing ang mga ito sa sariling obserbasyon at lokal na impormasyon. Hindi sila nangangahulugang tiyak ang kondisyon ng bawat tanim.`
      : `${scanSummary}These indices are broad observations for the selected area and the available data period. Compare them with your own field observations and local information. They do not establish the condition of every plant in the field.`;
  }

  if (/hello|hi\b|hey|kumusta|kamusta/.test(question)) {
    return isTagalog
      ? "Kumusta. Maaari kitang tulungan maintindihan ang NDVI, NDWI, mga petsa ng satellite data, at pagkakaiba ng forecast at opisyal na babala."
      : "Hello. I can explain NDVI, NDWI, satellite observation dates, and the difference between a forecast and an official warning.";
  }

  return isTagalog
    ? "Local na gabay lang ito at hindi ito konektado sa AI model. Subukan mong itanong ang NDVI, NDWI, petsa ng satellite data, forecast at opisyal na babala, o ang kasalukuyang scan."
    : "This is a local guide and is not connected to an AI model. Try asking about NDVI, NDWI, satellite dates, forecasts and official warnings, or your current scan.";
}

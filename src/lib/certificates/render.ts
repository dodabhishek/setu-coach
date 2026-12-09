function escapeXml(text: string) {
  return text.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[character]!,
  );
}

export function renderCertificate(input: {
  name: string;
  course: string;
  issuedDate: string;
  verificationId: string;
}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
  <rect width="1200" height="800" fill="#fff"/><rect x="30" y="30" width="1140" height="740" fill="none" stroke="#234a42" stroke-width="4"/>
  <g fill="#234a42" text-anchor="middle" font-family="Georgia,serif">
  <text x="600" y="150" font-size="28">SetuCoach</text><text x="600" y="245" font-size="42">Certificate of Completion</text>
  <text x="600" y="325" font-size="22">Awarded to</text><text x="600" y="400" font-size="32" textLength="1000" lengthAdjust="spacingAndGlyphs">${escapeXml(input.name)}</text>
  <text x="600" y="480" font-size="24" textLength="1000" lengthAdjust="spacingAndGlyphs">${escapeXml(input.course)}</text>
  <text x="600" y="590" font-size="20">Issued ${escapeXml(input.issuedDate)}</text><text x="600" y="660" font-size="18">Verification ID: ${escapeXml(input.verificationId)}</text>
  </g></svg>`;
}

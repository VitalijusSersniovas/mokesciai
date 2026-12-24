(() => {
  "use strict";

  // All PDF strings below carry one byte per character, including JPEG streams.
  // Never write a JavaScript string with Unicode text directly to the document.
  const hex = n => n.toString(16).padStart(2, "0");
  const unicode = char => char.split("").map(c => c.charCodeAt(0).toString(16).padStart(4, "0")).join("");
  const ref = id => id + " 0 R";
  const stream = (body, options = "") => "<< /Length " + body.length + " " + options + " >>\nstream\n" + body + "\nendstream";

  // Embed only the glyphs used, from the device's own sans-serif font. Type 3
  // stencils and a Unicode map preserve Lithuanian even on a different device.
  function makeFont(add, weight) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 96;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.font = weight + " 64px sans-serif";
    ctx.textBaseline = "alphabetic";
    const glyphs = new Map();
    function glyph(char) {
      if (!glyphs.has(char)) {
        const width = Math.round(ctx.measureText(char).width * 100) / 100;
        glyphs.set(char, { code: glyphs.size + 1, width });
      }
      return glyphs.get(char);
    }
    function embed() {
      const names = [], widths = [], paths = [], codes = [];
      if (glyphs.size > 255) throw new Error("Too many distinct PDF glyphs");
      for (const [char, { code, width }] of glyphs) {
        const name = "/g" + code;
        names.push(name);
        widths.push(width);
        codes.push("<" + hex(code) + "> <" + unicode(char) + ">");
        let body = width + " 0 -12 -24 84 72 d1\n";
        if (char !== " ") {
          ctx.clearRect(0, 0, 96, 96);
          ctx.fillText(char, 12, 72);
          const pixels = ctx.getImageData(0, 0, 96, 96).data;
          let mask = "";
          for (let i = 3; i < pixels.length; i += 32) {
            let byte = 0;
            for (let bit = 0; bit < 8; bit++) byte = (byte << 1) | (pixels[i + bit * 4] >= 128);
            mask += String.fromCharCode(byte);
          }
          body += "96 0 0 96 -12 -24 cm\nBI /W 96 /H 96 /IM true /BPC 1 /D [1 0] ID\n" + mask + "\nEI";
        }
        paths.push(name + " " + ref(add(stream(body))));
      }
      let cmap = "/CIDInit /ProcSet findresource begin 12 dict begin begincmap\n" +
        "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n" +
        "/CMapName /ReportUnicode def /CMapType 2 def\n1 begincodespacerange\n<00> <ff>\nendcodespacerange\n";
      for (let i = 0; i < codes.length; i += 100) {
        const chunk = codes.slice(i, i + 100);
        cmap += chunk.length + " beginbfchar\n" + chunk.join("\n") + "\nendbfchar\n";
      }
      cmap += "endcmap CMapName currentdict /CMap defineresource pop end end";
      const map = add(stream(cmap));
      return add("<< /Type /Font /Subtype /Type3 /FontBBox [-12 -24 84 72] " +
        "/FontMatrix [0.015625 0 0 0.015625 0 0] /Resources << >> " +
        "/FirstChar 1 /LastChar " + names.length + " /Widths [" + widths.join(" ") + "] " +
        "/CharProcs << " + paths.join(" ") + " >> /ToUnicode " + ref(map) +
        " /Encoding << /Type /Encoding /Differences [1 " + names.join(" ") + "] >> >>");
    }
    return {
      embed,
      width: (s, size) => Array.from(s).reduce((sum, c) => sum + glyph(c).width, 0) * size / 64,
      encode: s => Array.from(s, c => hex(glyph(c).code)).join(""),
    };
  }

  window.taxReportPdf = function (data) {
    const objects = [null, null, null]; // Catalogue and page tree are filled last.
    const add = body => objects.push(body) - 1;
    const regular = makeFont(add, 400), bold = makeFont(add, 700);
    const pages = [];
    const dark = "0.09 0.16 0.24", muted = "0.25 0.34 0.44", blue = "0.13 0.29 0.46";
    const left = 36, right = 559, bottom = 788;
    let page, y;
    const draw = command => page.content.push(command);
    function rect(x, top, width, height, color) {
      draw(color + " rg " + x + " " + (842 - top - height) + " " + width + " " + height + " re f");
    }
    function text(value, x, top, size, font = regular, color = dark, alignRight = false) {
      const s = String(value).replace(/\s/g, " ");
      if (alignRight) x -= font.width(s, size);
      draw("BT " + color + " rg /" + (font === bold ? "B" : "R") + " " + size + " Tf " +
        x.toFixed(2) + " " + (842 - top - size) + " Td <" + font.encode(s) + "> Tj ET");
    }
    function link(url, x, top, w, h) {
      if (!/^https:\/\//.test(url)) return;
      const uri = encodeURI(url).replace(/[()\\]/g, c => "\\" + c);
      const box = [x, 842 - top - h, x + w, 842 - top].join(" ");
      page.links.push(ref(add("<< /Type /Annot /Subtype /Link /Rect [" + box + "] /Border [0 0 0] " +
        "/A << /S /URI /URI (" + uri + ") >> >>")));
    }
    function startPage() {
      page = { content: [], links: [], photos: [] };
      pages.push(page);
      y = 35;
      if (pages.length > 1) {
        text(data.title, left, y, 11, bold, muted);
        y += 24;
      }
    }
    function room(height) {
      if (y + height > bottom) startPage();
    }
    function lines(value, width, size, font = regular) {
      const out = [];
      let line = "";
      for (const word of String(value || "").trim().split(/\s+/)) {
        if (line && font.width(line + " " + word, size) > width) {
          out.push(line);
          line = "";
        }
        if (line) line += " ";
        for (const c of word) {
          if (line && font.width(line + c, size) > width) {
            out.push(line);
            line = "";
          }
          line += c;
        }
      }
      if (line) out.push(line);
      return out;
    }
    function paragraph(value, size = 10, font = regular, color = muted) {
      for (const line of lines(value, right - left, size, font)) {
        room(size + 4);
        text(line, left, y, size, font, color);
        y += size + 4;
      }
    }
    function heading(value, reserve = 40) {
      room(28 + lines(value, right - left, 15, bold).length * 19 + reserve);
      y += 13;
      paragraph(value, 15, bold, dark);
      y += 6;
    }
    function measureRow([label, amount, description]) {
      const amountWidth = Math.min(230, Math.max(100, bold.width(String(amount), 11) + 10));
      const labels = lines(label, right - left - 26 - amountWidth, 10.5);
      const details = lines(description, right - left - 26 - amountWidth, 9.5);
      const amounts = lines(amount, amountWidth, 11, bold);
      const height = 13 + Math.max(labels.length + details.length, amounts.length) * 14;
      return {labels, details, amounts, height};
    }
    function row(item, highlight = false) {
      const {labels, details, amounts, height} = measureRow(item);
      room(height);
      if (highlight) rect(left, y, right - left, height, "0.93 0.95 0.98");
      labels.forEach((s, i) => text(s, left + 7, y + 6 + i * 14, 10.5));
      details.forEach((s, i) => text(s, left + 7, y + 6 + (labels.length + i) * 14, 9.5, regular, muted));
      amounts.forEach((s, i) => text(s, right - 7, y + 6 + i * 14, 11, bold, blue, true));
      y += height;
      rect(left, y, right - left, 0.6, "0.84 0.88 0.92");
    }

    startPage();
    paragraph(data.title, 22, bold, dark);
    y += 4;
    paragraph(data.notice);
    paragraph(data.mode);
    if (data.caveat) {
      y += 6;
      paragraph("Skaičiavimo pastaba. " + data.caveat, 10, regular, "0.44 0.23 0.12");
    }
    heading(data.annualTitle, 90);
    rect(left, y, right - left, 46, blue);
    text("Bendra suma", left + 12, y + 15, 11, bold, "1 1 1");
    text(data.total, right - 12, y + 9, 20, bold, "1 1 1", true);
    y += 52;
    text("Mokestis arba įmoka", left + 7, y, 9, bold, muted);
    text("Suma", right - 7, y, 9, bold, muted, true);
    y += 14;
    for (const item of data.rows) row(item);
    if (data.purchases.length) heading("Kam ir kiek išleidau per metus?", 118);
    for (const item of data.purchases) {
      room(40 + 27 * (item.amounts.length + (item.taxes != null)));
      y += 8;
      paragraph(item.name, 12, bold, blue);
      for (const pair of item.amounts) row(pair);
      if (item.taxes != null) row(["Mokesčiai už pirkinius per metus", item.taxes], true);
      if (item.note) paragraph(item.note, 9);
    }

    // One row per product keeps amounts together, including across page breaks.
    if (data.products.length) heading(data.productTitle, 60);
    for (const item of data.products) {
      const label = lines(item.name, 262, 11, bold);
      const price = lines(item.price, 262, 9);
      const quantity = lines(item.quantity, 163, 12, bold);
      const height = Math.max(56, 14 + (label.length + price.length) * 14, 28 + quantity.length * 15);
      room(height);
      if (item.photo?.startsWith("data:image/jpeg;base64,")) {
        const bytes = atob(item.photo.split(",")[1]);
        const image = add(stream(bytes, "/Type /XObject /Subtype /Image /Width 420 /Height 280 " +
          "/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode"));
        page.photos.push("/I" + image + " " + ref(image));
        draw("q 66 0 0 44 " + left + " " + (842 - y - 50) + " cm /I" + image + " Do Q");
      }
      const x = item.photo ? left + 77 : left + 7;
      label.forEach((s, i) => text(s, x, y + 8 + 14 * i, 11, bold));
      price.forEach((s, i) => text(s, x, y + 10 + 14 * (label.length + i), 9, regular, muted));
      quantity.forEach((s, i) => text(s, right - 7, y + 8 + 15 * i, 12, bold, blue, true));
      if (item.url) {
        text("Dalytis", right - 7, y + height - 19, 9, bold, blue, true);
        link(item.url, right - 66, y + height - 25, 66, 24);
      }
      y += height;
      rect(left, y, right - left, 0.6, "0.84 0.88 0.92");
    }
    if (data.budget?.groups?.length) {
      // Use the actual wrapped heights to keep each total and its rows together.
      data.budget.groups.forEach((group, index) => {
        const total = [group.title, group.amount, group.basis];
        const header = measureRow(total).height + (group.rows.length ? 23 : 0);
        const height = group.rows.reduce((sum, item) => sum + measureRow(item).height, header);
        if (index === 0) heading(data.budget.title, Math.min(height, 650));
        else {
          room(Math.min(height + 14, 725));
          y += 14;
        }
        function groupHeading() {
          row(total, true);
          if (!group.rows.length) return;
          text("Šios sumos paskirstymas", left + 7, y + 6, 9.5, bold, muted);
          text("Suma", right - 7, y + 6, 9.5, bold, muted, true);
          y += 23;
        }
        groupHeading();
        for (const item of group.rows) {
          if (y + measureRow(item).height > bottom) {
            startPage();
            groupHeading();
          }
          row(item);
        }
      });
    } else if (data.budget) {
      const count = data.budget.rows.length;
      heading(data.budget.title, Math.min(560, count * 27 + 22));
      data.budget.rows.forEach((item, index) => row(item, data.budget.stateSplit && index < (data.budget.headerRows ?? 2)));
    }
    if (data.institutions.length) {
      const noticeHeight = lines(data.institutionNotice, right - left, 10).length * 14;
      const rowsHeight = data.institutions.reduce((sum, item) => sum + measureRow(item).height, 0);
      heading(data.institutionTitle, Math.min(650, noticeHeight + rowsHeight));
      paragraph(data.institutionNotice);
      for (const item of data.institutions) row(item);
    }
    if (data.method) {
      room(44);
      text("Kaip skaičiuojame?", left, y + 17, 11, bold, blue);
      link(data.method, left, y + 10, 135, 28);
    }
    pages.forEach((p, index) => {
      page = p;
      rect(left, 803, right - left, 0.7, "0.79 0.84 0.9");
      text(data.title, left, 811, 9, regular, muted);
      text((index + 1) + " / " + pages.length, right, 811, 9, bold, muted, true);
    });
    const fonts = "/Font << /R " + ref(regular.embed()) + " /B " + ref(bold.embed()) + " >>";
    const kids = pages.map(p => {
      const content = add(stream(p.content.join("\n")));
      return ref(add("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << " +
        fonts + " /XObject << " + p.photos.join(" ") + " >> >> /Contents " + ref(content) +
        " /Annots [" + p.links.join(" ") + "] >>"));
    });
    objects[1] = "<< /Type /Catalog /Pages 2 0 R /Lang (lt-LT) >>";
    objects[2] = "<< /Type /Pages /Count " + kids.length + " /Kids [" + kids.join(" ") + "] >>";
    let pdf = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
    const offsets = ["0000000000 65535 f "];
    for (let i = 1; i < objects.length; i++) {
      offsets.push(String(pdf.length).padStart(10, "0") + " 00000 n ");
      pdf += i + " 0 obj\n" + objects[i] + "\nendobj\n";
    }
    const start = pdf.length;
    return pdf + "xref\n0 " + objects.length + "\n" + offsets.join("\n") +
      "\ntrailer\n<< /Size " + objects.length + " /Root 1 0 R >>\nstartxref\n" + start + "\n%%EOF\n";
  };
})();

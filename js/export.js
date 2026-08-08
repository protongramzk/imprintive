// Export Engine supporting Multi-scale PNG, SVG, multipage PDF, and multi-slide PPTX
const ExportEngine = {
  /**
   * Captures and downloads active page canvas as PNG
   * @param {number} scale scale factor (1, 2, 4)
   */
  async exportSinglePNG(scale = 2) {
    const target = document.getElementById('captureTarget');
    if (!target) return;

    try {
      const canvas = await html2canvas(target, {
        backgroundColor: null,
        scale: scale,
        useCORS: true
      });
      const link = document.createElement('a');
      link.download = `cassava-design-${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (err) {
      console.error('PNG export failed', err);
      alert('PNG export failed. Please check CORS resources.');
    }
  },

  /**
   * Captures active page canvas as SVG using dom-to-image
   */
  async exportSingleSVG() {
    const target = document.getElementById('captureTarget');
    if (!target) return;

    try {
      const dataUrl = await domtoimage.toSvg(target);
      const link = document.createElement('a');
      link.download = `cassava-design-${Date.now()}.svg`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('SVG Export Error:', err);
      alert('Failed to export SVG. Ensure no blocked CDN/CORS styles are active.');
    }
  },

  /**
   * Captures active page canvas as single 1:1 ratio PDF document
   */
  async exportSinglePDF() {
    const target = document.getElementById('captureTarget');
    if (!target) return;

    try {
      const canvas = await html2canvas(target, { scale: 2, useCORS: true });
      const imgData = canvas.toDataURL('image/png');
      const { jsPDF } = window.jspdf;

      const width = target.clientWidth;
      const height = target.clientHeight;

      const pdf = new jsPDF({
        orientation: width > height ? 'landscape' : 'portrait',
        unit: 'px',
        format: [width, height]
      });

      pdf.addImage(imgData, 'PNG', 0, 0, width, height);
      pdf.save(`cassava-design-${Date.now()}.pdf`);
    } catch (err) {
      console.error('PDF Single Page Export Error:', err);
      alert('Failed to export PDF.');
    }
  },

  /**
   * Generates multiple canvases internally and zips them into a bulk pack
   * @param {Object} pagesState full project pages
   * @param {string} sizeStr width:height (e.g. 360:360)
   * @param {number} scale scale factor (1, 2, 4)
   */
  async exportBulkPNG(pagesState, sizeStr, scale = 2) {
    if (typeof JSZip === 'undefined') {
      alert('JSZip library is missing. Make sure JSZip is linked in the index.html CDN.');
      return;
    }

    const zip = new JSZip();
    const pageKeys = Object.keys(pagesState);
    if (pageKeys.length === 0) return;

    // Temporary element to render each page cleanly in isolation
    const tempContainer = document.createElement('div');
    tempContainer.style.position = 'absolute';
    tempContainer.style.left = '-9999px';
    tempContainer.style.top = '-9999px';

    const [w, h] = sizeStr.split(':').map(Number);
    tempContainer.style.width = `${w}px`;
    tempContainer.style.height = `${h}px`;
    tempContainer.className = 'canvas-container';

    // Copy global CSS styles & variables inside temp container
    const stylesClone = document.getElementById('compiledStyle').cloneNode(true);
    const importsClone = document.getElementById('dynamicImports').cloneNode(true);

    const innerRender = document.createElement('div');
    innerRender.id = 'tempRender';
    innerRender.style.width = '100%';
    innerRender.style.height = '100%';

    tempContainer.appendChild(importsClone);
    tempContainer.appendChild(stylesClone);
    tempContainer.appendChild(innerRender);
    document.body.appendChild(tempContainer);

    for (let i = 0; i < pageKeys.length; i++) {
      const pageName = pageKeys[i];
      const page = pagesState[pageName];

      // Compiles current page elements
      stylesClone.textContent = ParserEngine.parseSassLike(page.style || '');

      // Temporarily swap renderer target and execute compiler
      const oldTarget = document.getElementById('renderTarget');
      // Create element for renderTarget mock
      const mockRender = document.createElement('div');
      mockRender.id = 'renderTarget';
      mockRender.style.width = '100%';
      mockRender.style.height = '100%';
      innerRender.innerHTML = '';
      innerRender.appendChild(mockRender);

      ParserEngine.processDefinitions(page.def || '');
      ParserEngine.parseIndentMarkup(page.view || '', mockRender);

      // Quick delay to let fonts and DOM structure settle
      await new Promise(resolve => setTimeout(resolve, 300));

      try {
        const canvas = await html2canvas(tempContainer, {
          backgroundColor: null,
          scale: scale,
          useCORS: true
        });
        const imgData = canvas.toDataURL('image/png').split(',')[1];
        zip.file(`${pageName}.png`, imgData, { base64: true });
      } catch (err) {
        console.error(`Bulk generation failed for page: ${pageName}`, err);
      }
    }

    // Tear down temp container
    document.body.removeChild(tempContainer);

    try {
      const content = await zip.generateAsync({ type: 'blob' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(content);
      link.download = `cassava-bulk-png-${Date.now()}.zip`;
      link.click();
    } catch (err) {
      console.error('ZIP generation failed', err);
      alert('Failed to generate ZIP package.');
    }
  },

  /**
   * Generates a single multipage PDF document containing all pages of the project
   */
  async exportMultipagePDF(pagesState, sizeStr) {
    const pageKeys = Object.keys(pagesState);
    if (pageKeys.length === 0) return;

    const { jsPDF } = window.jspdf;
    const [w, h] = sizeStr.split(':').map(Number);
    const pdf = new jsPDF({
      orientation: w > h ? 'landscape' : 'portrait',
      unit: 'px',
      format: [w, h]
    });

    const tempContainer = document.createElement('div');
    tempContainer.style.position = 'absolute';
    tempContainer.style.left = '-9999px';
    tempContainer.style.top = '-9999px';
    tempContainer.style.width = `${w}px`;
    tempContainer.style.height = `${h}px`;
    tempContainer.className = 'canvas-container';

    const stylesClone = document.getElementById('compiledStyle').cloneNode(true);
    const importsClone = document.getElementById('dynamicImports').cloneNode(true);
    const innerRender = document.createElement('div');
    innerRender.id = 'tempRender';
    innerRender.style.width = '100%';
    innerRender.style.height = '100%';

    tempContainer.appendChild(importsClone);
    tempContainer.appendChild(stylesClone);
    tempContainer.appendChild(innerRender);
    document.body.appendChild(tempContainer);

    for (let i = 0; i < pageKeys.length; i++) {
      const pageName = pageKeys[i];
      const page = pagesState[pageName];

      stylesClone.textContent = ParserEngine.parseSassLike(page.style || '');

      const mockRender = document.createElement('div');
      mockRender.id = 'renderTarget';
      mockRender.style.width = '100%';
      mockRender.style.height = '100%';
      innerRender.innerHTML = '';
      innerRender.appendChild(mockRender);

      ParserEngine.processDefinitions(page.def || '');
      ParserEngine.parseIndentMarkup(page.view || '', mockRender);

      await new Promise(resolve => setTimeout(resolve, 300));

      try {
        const canvas = await html2canvas(tempContainer, {
          scale: 2,
          useCORS: true
        });
        const imgData = canvas.toDataURL('image/png');

        if (i > 0) {
          pdf.addPage([w, h], w > h ? 'landscape' : 'portrait');
        }
        pdf.addImage(imgData, 'PNG', 0, 0, w, h);
      } catch (err) {
        console.error(`Multipage PDF generation failed for page: ${pageName}`, err);
      }
    }

    document.body.removeChild(tempContainer);
    pdf.save(`cassava-multipage-${Date.now()}.pdf`);
  },

  /**
   * Generates custom multi-slide PowerPoint presentation (PPTX) using PptxGenJS CDN
   */
  async exportPresentationPPTX(pagesState, sizeStr) {
    if (typeof PptxGenJS === 'undefined') {
      alert('PptxGenJS library is missing. Make sure PptxGenJS is linked in the index.html CDN.');
      return;
    }

    const pptx = new PptxGenJS();
    const pageKeys = Object.keys(pagesState);
    if (pageKeys.length === 0) return;

    const [w, h] = sizeStr.split(':').map(Number);

    // Set slide dimensions dynamically
    // PPTX layout expects inches: 1 px = 0.010416 inches roughly
    const slideW = w * 0.010416;
    const slideH = h * 0.010416;

    pptx.defineLayout({
      name: 'CUSTOM_SIZE',
      width: slideW,
      height: slideH
    });
    pptx.layout = 'CUSTOM_SIZE';

    const tempContainer = document.createElement('div');
    tempContainer.style.position = 'absolute';
    tempContainer.style.left = '-9999px';
    tempContainer.style.top = '-9999px';
    tempContainer.style.width = `${w}px`;
    tempContainer.style.height = `${h}px`;
    tempContainer.className = 'canvas-container';

    const stylesClone = document.getElementById('compiledStyle').cloneNode(true);
    const importsClone = document.getElementById('dynamicImports').cloneNode(true);
    const innerRender = document.createElement('div');
    innerRender.id = 'tempRender';
    innerRender.style.width = '100%';
    innerRender.style.height = '100%';

    tempContainer.appendChild(importsClone);
    tempContainer.appendChild(stylesClone);
    tempContainer.appendChild(innerRender);
    document.body.appendChild(tempContainer);

    for (let i = 0; i < pageKeys.length; i++) {
      const pageName = pageKeys[i];
      const page = pagesState[pageName];

      stylesClone.textContent = ParserEngine.parseSassLike(page.style || '');

      const mockRender = document.createElement('div');
      mockRender.id = 'renderTarget';
      mockRender.style.width = '100%';
      mockRender.style.height = '100%';
      innerRender.innerHTML = '';
      innerRender.appendChild(mockRender);

      ParserEngine.processDefinitions(page.def || '');
      ParserEngine.parseIndentMarkup(page.view || '', mockRender);

      await new Promise(resolve => setTimeout(resolve, 300));

      try {
        const canvas = await html2canvas(tempContainer, {
          scale: 2,
          useCORS: true
        });
        const imgData = canvas.toDataURL('image/png');

        const slide = pptx.addSlide();
        slide.addImage({
          data: imgData,
          x: 0,
          y: 0,
          w: slideW,
          h: slideH
        });
      } catch (err) {
        console.error(`PPTX generation failed for page: ${pageName}`, err);
      }
    }

    document.body.removeChild(tempContainer);

    try {
      await pptx.writeFile({ fileName: `cassava-slides-${Date.now()}.pptx` });
    } catch (err) {
      console.error('PPTX file write failed', err);
      alert('Failed to generate presentation PPTX.');
    }
  }
};

window.ExportEngine = ExportEngine;

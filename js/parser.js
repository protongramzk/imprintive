// Parsing and compiler module supporting Indent Markup and Sass-like CSS syntax
const ParserEngine = {
  /**
   * Splitter: Parses AIO string into page-grouped blocks
   * Each page can have its own {#DEF#}, {#VIEW#}, {#STYLE#}
   * Multi-page splits are structured with: {pageName: {def: '', view: '', style: ''}}
   */
  parseMultiPageAIO(rawText) {
    const pages = {};

    // First, split rawText into page declarations if any.
    // Standard page format: {#PAGE: pageName#}
    // If no page marker exists, we wrap it in a default 'PAGE_1' index
    const pageRegex = /\{#PAGE:\s*([a-zA-Z0-9_\-\s]+)\s*#\}/g;
    const splitIndices = [];
    let match;

    while ((match = pageRegex.exec(rawText)) !== null) {
      splitIndices.push({
        name: match[1].trim(),
        index: match.index,
        headerLength: match[0].length
      });
    }

    if (splitIndices.length === 0) {
      // Single page fallback
      pages['PAGE_1'] = this.parseAIOSections(rawText);
    } else {
      for (let i = 0; i < splitIndices.length; i++) {
        const current = splitIndices[i];
        const next = splitIndices[i + 1];
        const start = current.index + current.headerLength;
        const end = next ? next.index : rawText.length;
        const pageContent = rawText.slice(start, end).trim();
        pages[current.name] = this.parseAIOSections(pageContent);
      }
    }

    return pages;
  },

  /**
   * Helper: Extracts individual section block contents
   */
  parseAIOSections(rawText) {
    const sections = { def: '', view: '', style: '' };

    const defMatch = rawText.match(/\{#DEF\#\}([\s\S]*?)(?=\{#VIEW\#\}|\{#STYLE\#\}|$)/i);
    const viewMatch = rawText.match(/\{#VIEW\#\}([\s\S]*?)(?=\{#DEF\#\}|\{#STYLE\#\}|$)/i);
    const styleMatch = rawText.match(/\{#STYLE\#\}([\s\S]*?)(?=\{#DEF\#\}|\{#VIEW\#\}|$)/i);

    if (defMatch) sections.def = defMatch[1].trim();
    if (viewMatch) sections.view = viewMatch[1].trim();
    if (styleMatch) sections.style = styleMatch[1].trim();

    return sections;
  },

  /**
   * Builds single AIO from in-memory pages state
   */
  buildMultiPageAIO(pagesState) {
    let result = '';
    const pageKeys = Object.keys(pagesState);

    pageKeys.forEach((pageName, idx) => {
      const page = pagesState[pageName];
      result += `{#PAGE: ${pageName}#}\n`;
      result += `{#DEF#}\n${page.def || ''}\n\n`;
      result += `{#VIEW#}\n${page.view || ''}\n\n`;
      result += `{#STYLE#}\n${page.style || ''}`;

      if (idx < pageKeys.length - 1) {
        result += '\n\n';
      }
    });

    return result;
  },

  /**
   * Enhanced Definition Engine: Loads CDN links and custom fonts
   */
  processDefinitions(defText) {
    const container = document.getElementById('dynamicImports');
    if (!container) return;
    container.innerHTML = '';

    const lines = defText.split('\n');
    lines.forEach(line => {
      const trimmed = line.trim();
      if (!trimmed) return;

      const fontMatch = trimmed.match(/^font\s*[:\s]?\s*["']?([^"']+)["']?$/i);
      const cssMatch = trimmed.match(/^css\s*[:\s]?\s*["']?([^"']+)["']?$/i);

      if (fontMatch) {
        let val = fontMatch[1].trim();
        let url = val;
        if (!val.startsWith('http://') && !val.startsWith('https://')) {
          const fontName = val.replace(/\s+/g, '+');
          url = `https://fonts.googleapis.com/css2?family=${fontName}:wght@400;600;700;800&display=swap`;
        }
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = url;
        container.appendChild(link);
      } else if (cssMatch) {
        const url = cssMatch[1].trim();
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = url;
        container.appendChild(link);
      }
    });
  },

  /**
   * Sass-Like Parser with indentation support
   */
  parseSassLike(code) {
    const lines = code.split('\n');
    let cssResult = '';
    let currentSelector = '';

    lines.forEach(line => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('//')) return;

      // Check if it's a selector or property
      // Class, ID, nested selectors, tag selector
      if (trimmed.startsWith('.') || trimmed.startsWith('#') || !trimmed.includes(' ')) {
        if (currentSelector) cssResult += '}\n';
        currentSelector = trimmed;
        cssResult += `${currentSelector} {\n`;
      } else {
        const spaceIndex = trimmed.indexOf(' ');
        if (spaceIndex !== -1) {
          const prop = trimmed.slice(0, spaceIndex);
          const val = trimmed.slice(spaceIndex + 1);
          cssResult += `  ${prop}: ${val};\n`;
        }
      }
    });

    if (currentSelector) cssResult += '}\n';
    return cssResult;
  },

  /**
   * Indent-Markup Parser supporting nested children elements.
   * Can accept an optional customTarget element to render into instead of #renderTarget.
   */
  parseIndentMarkup(markupText, customTarget = null) {
    const renderTarget = customTarget || document.getElementById('renderTarget');
    if (!renderTarget) return;
    renderTarget.innerHTML = '';

    const tempDiv = document.createElement('div');
    tempDiv.style.height = '100%';
    const stack = [{ indent: -1, el: tempDiv }];

    const lines = markupText.split('\n');
    lines.forEach(line => {
      if (!line.trim()) return;
      const indent = line.search(/\S/);
      const content = line.trim();

      const firstSpace = content.indexOf(' ');
      let selector = firstSpace === -1 ? content : content.slice(0, firstSpace);
      let textContent = firstSpace === -1 ? '' : content.slice(firstSpace + 1);

      let tagName = 'div';
      let className = '';
      let idName = '';

      if (selector.startsWith('.')) {
        className = selector.slice(1);
      } else if (selector.startsWith('#')) {
        idName = selector.slice(1);
      } else if (selector.includes('.')) {
        const parts = selector.split('.');
        tagName = parts[0];
        className = parts.slice(1).join(' ');
      } else {
        tagName = selector;
      }

      const el = document.createElement(tagName);
      if (className) el.className = className;
      if (idName) el.id = idName;
      if (textContent) {
        // Material icons support
        if (tagName === 'i' && className.includes('material-symbols-outlined')) {
          el.innerHTML = textContent;
        } else {
          el.textContent = textContent;
        }
      }

      while (stack.length > 1 && stack[stack.length - 1].indent >= indent) {
        stack.pop();
      }

      stack[stack.length - 1].el.appendChild(el);
      stack.push({ indent, el });
    });

    renderTarget.appendChild(tempDiv);
  }
};

window.ParserEngine = ParserEngine;

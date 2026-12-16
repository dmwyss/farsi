
const miniBarGraph = {
    // Configurable outer dimensions
    oConfig: {
        iOuterWidth: 250,       // Drawing W.
        iOuterHeight:  32,      // Drawing H.
        iOneHour: 3600,         // Const. Secs in an hour.
        iDaysToShow: 30,        // Forced nr of bars.
        iHorizBarInterval: 900, // Gap in mins between horz lines.
        iPaddingX: 5,            // Space between outside and graph.
        iPaddingY: 3,            // Space between outside and graph.
        iBarGap: 3,             // Space between each bar.
        isToolTip: false        // Show hover info.
    },
    oData: null,
    init: function(sWrapperElementId) {
        this.sWrapperElementId = sWrapperElementId;
        this.parseData();
        return this;
    },
    round2: function(vIn) {
        return Math.round(vIn * 100) / 100;
    },
    render: function() {
        const container = document.getElementById(this.sWrapperElementId);
        //const avEntries = Object.entries(studyTimerData);
        const avEntries = Object.entries(this.oData);
        let maxDuration = Math.max(...avEntries.map(([, item]) => item.iDuration));
        // This line truncates all bars to max of one hour. No reward for > 1 hr.
        maxDuration = Math.min(maxDuration, this.oConfig.iOneHour);

        const svgNS = "http://www.w3.org/2000/svg"; //////http://w3.org";
        const svgDomObj = document.createElementNS(svgNS, "svg");
        svgDomObj.setAttribute("width", this.oConfig.iOuterWidth);
        svgDomObj.setAttribute("height", this.oConfig.iOuterHeight);
        svgDomObj.setAttribute("viewBox", `0 0 ${this.oConfig.iOuterWidth} ${this.oConfig.iOuterHeight}`);
        svgDomObj.style.display = "block";

        // Group to hold all bg lines.
        const gLines = document.createElementNS(svgNS, "g");
        gLines.id = "bgLines";
        gLines.setAttribute("stroke", "#2349");
        gLines.setAttribute("stroke-width", "1");
        svgDomObj.appendChild(gLines);

        // 1. Draw horizontal bg lines at every N interval of iDuration
        let iInnerMaxHeight = this.oConfig.iOuterHeight - (this.oConfig.iPaddingY * 2);
        for (let val = 0; val <= maxDuration; val += this.oConfig.iHorizBarInterval) {
            const yPos = this.round2(iInnerMaxHeight - ((val / maxDuration) * iInnerMaxHeight));
            const line = document.createElementNS(svgNS, "line");
            line.setAttribute("x1", this.oConfig.iPaddingX);
            line.setAttribute("y1", yPos + this.oConfig.iPaddingY);
            line.setAttribute("x2", this.oConfig.iOuterWidth - this.oConfig.iPaddingX);
            line.setAttribute("y2", yPos + this.oConfig.iPaddingY);
            //line.setAttribute("stroke", "#2349");
            //line.setAttribute("stroke-width", "1");
            gLines.appendChild(line);
        }

        // Group to hold all bg lines.
        const gBars = document.createElementNS(svgNS, "g");
        gBars.id = "bgBars";
        gBars.setAttribute("fill", "#888");
        svgDomObj.appendChild(gBars);

        // 2. Draw bars relative to maxDuration
        const barGap = this.oConfig.iBarGap;
        const totalGaps = barGap * (avEntries.length - 1);
        const barWidth = this.round2(Math.max(1, (this.oConfig.iOuterWidth - totalGaps - (2 * this.oConfig.iPaddingX)) / avEntries.length));

        avEntries.forEach(([id, item], index) => {
            if (item.iDuration === 0) {
                // Don't render a box with a height of 0.
                // This will trigger a gap - which is expected.
                return;
            }
            const ratio = (item.iDuration / maxDuration);
            const barHeight = Math.min(Math.ceil(ratio * (iInnerMaxHeight)), iInnerMaxHeight);
            const x = this.round2((index * (barWidth + barGap)) + this.oConfig.iPaddingX);
            const y = Math.round(iInnerMaxHeight - barHeight + (this.oConfig.iPaddingY * 1));

            const rect = document.createElementNS(svgNS, "rect");
            rect.setAttribute("x", x);
            rect.setAttribute("y", y);
            rect.setAttribute("width", barWidth);
            rect.setAttribute("height", barHeight);

            // Native hover tooltip
            if (this.oConfig.isToolTip) {
                const title = document.createElementNS(svgNS, "title");
                title.textContent = `ID: ${id} | Date: ${item.sDate} | Duration: ${item.iDuration}`;
                rect.appendChild(title);
            }

            gBars.appendChild(rect);
        });

        container.innerHTML = "";
        container.appendChild(svgDomObj);
        /* Use this to serialize the graph to a string.
        const serializer = new XMLSerializer();
        let sSvg = serializer.serializeToString(svgDomObj);
        sSvg = sSvg.replaceAll("><", ">\n<");
        */
    },
    parseData: function() {
        // Fill empty days.
        // EG if you have days 100,101,103 - add 102.
        let oDataCopy = JSON.parse(JSON.stringify(studyTimerData));
        let iPrevKey = -1;
        let iFirstKey = -1;
        this.oData = {};
        for (vKey in oDataCopy) {
            let iKey = parseInt(vKey);
            if (iPrevKey === -1) {
                // Set this as first, add to data and continue.
                iPrevKey = iKey;
                iFirstKey = iKey;
                this.oData[vKey] = oDataCopy[vKey];
                continue;
            }
            while ((iPrevKey + 1) < iKey) {
                iPrevKey++;
                // Add blanks.
                this.oData["" + iPrevKey] = {
                    iDuration: 0
                };
            }
            iPrevKey = iKey;
            this.oData[vKey] = oDataCopy[vKey];
        }
        this.oData = this.normalizeObjectCount(this.oData, this.oConfig.iDaysToShow);
    },
    normalizeObjectCount: function(obj, targetCount) {
        const entries = Object.entries(obj);
        // 1. Too many attributes: remove from the start
        if (entries.length > targetCount) {
            return Object.fromEntries(entries.slice(entries.length - targetCount));
        }
        // 2. Too few attributes: prepend sequential fake ones
        if (entries.length < targetCount) {
            const needed = targetCount - entries.length;
            // Use the first real key as the anchor, or default to `needed` if empty
            const firstKey = entries.length > 0 ? Number(entries[0][0]) : needed;
            const fakeEntries = [];
            for (let i = needed; i > 0; i--) {
                const fakeKey = String(firstKey - i);
                fakeEntries.push([fakeKey, {
                    "iDuration": 0
                }]); // Blank fake object
            }
            return Object.fromEntries([...fakeEntries, ...entries]);
        }
        // 3. Exact match: return original object.
        return obj;
    }
}

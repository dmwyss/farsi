const EN = 0;
const FA = 1;
const ARROW = {
    LEFT:  0,
    UP:    1,
    RIGHT: 2,
    DOWN:  3
}
// These are necessary because sometimes some rows are hidden, and if you go
// to the previous row in the global order it might not exist in the DOM.
let iGetNextTrAttempts = 0; // How many trs above or below skipped to find next,
let iGetNextTrAttemptsMax = 1000; // More than in list. Stop infinite loop.

const asArrowKeys = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'];
const vocab = {
    dict: null,
    list: null, // Sorted array. Gets resorted a lot.
    sLastSortField: "UNSET",
    ixFocus: -1,
    iLangShown: EN,
    iLangGuess: FA,
    iColHiddenForGuess: 2,
    aoGroops: null,
    dictGroops: null,
    filter: null, // currently only works on star. Later filter like this: {object:"sakhtBase", fieldName: "title", find:"xxx"},
    rowFocus: null,
    iMaxIdFound: -1,
    userSettings: {
        lastSort: "sSortSakhti",
        testMode: "read",
        iIdStarCurr: 1
        // oFilter: null // Sometimes set.
    },
    updateUserSetting: function(sFieldId, vValue) {
        this.userSettings[sFieldId] = vValue;
        localStorageManager.set("user_settings", this.userSettings);
    },
    testState: {
        phase: "tell", // Can be "ask or "tell"
        isEnterKeyMessageAlreadyShown: false,
        next: function() {
            console.log("testState.next");
            if (vocab.userSettings.testMode !== "test") {
                console.log("invalid testState.next call. not in test mode");
                return;
            }
            if (this.phase === "ask") {
                // ask
                // Currently hiding the answer.
                this.phase = "tell";
                this.showHideAnswer();
            } else {
                // tell
                // Currently showing the answer.
                vocab.next(1); // Go next.
                // Hide the answer.
                this.phase = "ask";
                this.showHideAnswer();
            }
            return this;
        },
        showHideAnswer: function() {
            studyTimer.bump();
            /*
            console.log("vocab.testState.showHideAnswer(" + (this.phase === "ask" ? "true" : "false") + ")");
            console.log("vocab.ixFocus = " + vocab.ixFocus + ")");
            */
            let uiTrTd = vocab.uiVocab.querySelector("#tr" + vocab.ixFocus + " td:nth-child(3)");
            if (uiTrTd) {
                uiTrTd.style.opacity = this.phase === "ask" ? "0.0" : "1.0";
            }
            return this;
        },
        reset: function() {
            //console.log("vocab.testState.reset()");
            return this;
        }
    },
    init: function() {
        this.aoGroops = aoGroopData;
        this.dictGroops = {};
        for (let ixG = 0; ixG < this.aoGroops.length; ixG++) {
            this.dictGroops[this.aoGroops[ixG].iId] = this.aoGroops[ixG];
        }
        this.userSettings = localStorageManager.get("user_settings", this.userSettings);

        console.log(this.userSettings);
        if (this.userSettings.hasOwnProperty("oFilter")) {
            // Set filter on load of the page, originally from localStore.
            this.filter = this.userSettings.oFilter;
        }
//        this.dict = this.parseRaw(); // reads text file.
        this.dict = this.parseJson(); // reads text file.
        bulkImport.init();
        if (bulkImport.isImportRunAndDataMigrated) {
            this.save_debounced();
            sakhtBase.save_debounced();
            bulkImport.resetImport();
        }
        this.initList();
        this.renderButtonRibbon();
        this.renderVocabTable();
        this.sortAndRenderTable(this.userSettings.lastSort);
        sakhtBase.collectGarbage();
        // remove testing only bulkImport.asBulkImportNewlyImported = [100]
        setTimeout(
            function() {
                if (bulkImport.asBulkImportNewlyImported.length > 0) {
                    for (let ixN = 0; ixN < bulkImport.asBulkImportNewlyImported.length; ixN++) {
                        let iId = bulkImport.asBulkImportNewlyImported[ixN];
                        let trN = document.querySelector("[data-key=\"" + iId + "\"]");
                        trN.querySelector(".sakhti").style.backgroundColor = "#F50";
                    }
                }

            },
         500)
    },
    migrate_one_time: function(oIn) {
        let oCopy = JSON.parse(JSON.stringify(oIn));
        let oOut = {};
        let iIdCursor = 0;
        for (sKey in oCopy) {
            iIdCursor++;
            let oCursor = oCopy[sKey];
            oCursor.sP = oCursor.p.contextText;
            oCursor.sE = oCursor.e.contextText;
            this.dict[sKey].vNewId = iIdCursor;
            /*
            delete oCursor.key; // = iIdCursor
            delete oCursor.p.key;
            delete oCursor.p.contextText;
            delete oCursor.p.contextHtml;
            delete oCursor.e.key;
            oCursor.e.s = oCursor.e.contextText;
            delete oCursor.e.contextText;
            delete oCursor.e.contextHtml;
            delete oCursor.meta;
            */
            delete oCursor.key; // = iIdCursor
            delete oCursor.p;
            delete oCursor.e;
            delete oCursor.meta;
            oOut[iIdCursor] = oCursor;
        }
        return oOut;
    },
    save: function() {
        this.save_debounced();
    },
    stripForSave: function(oIn) {
        // Only core data gets saved.
        // Metadata is worked out on the fly.
        // Ranking, groops etc are held separately.
        let oCopy = JSON.parse(JSON.stringify(oIn));
        for (sKey in oCopy) {
            let oCursor = oCopy[sKey];
            delete oCursor.meta;
        }
        return oCopy;
    },
    save_debounced: function() {
        let sFileNameVocab = "data/oVocab.js";
        let oBodyVocab = this.stripForSave(this.dict);
        let sBodyVocab = JSON.stringify(oBodyVocab); //, null, 1);
        sBodyVocab = sBodyVocab.replaceAll("\"},\"", "\"},\n\"")
        sBodyVocab = "let oVocab = " + sBodyVocab + ";";
        sBodyVocab = sBodyVocab.split("}};").join("}\n};\n");
        sBodySakhti = sBodyVocab.split("oVocab = {").join("oVocab = {\n");
        pywriter.save("farsiVocab", sFileNameVocab, sBodyVocab, this.saveCallbackMethod());
    },
    do_data_migration_one_time_vocab_and_sakhti: function() {
        let sFileNameVocab = "data/oVocab.js";
        let oBodyVocab = this.migrate_one_time(this.dict);
        // Main data
        let sBodyVocab = JSON.stringify(oBodyVocab); //, null, 1);
        sBodyVocab = sBodyVocab.replaceAll("\"},\"", "\"},\n\"")
        sBodyVocab = "let oVocab = " + sBodyVocab + ";";
        sBodyVocab = sBodyVocab.split("}};").join("}\n};\n");
        sBodySakhti = sBodyVocab.split("oVocab = {").join("oVocab = {\n");
        pywriter.save("farsiVocab", sFileNameVocab, sBodyVocab, this.saveCallbackMethod());
        // Sakhti data
        let sFileNameSakhti = "data/oSakhti.bak.js";
        let oBodySakhti = this.migrateSakhti_one_time_then_throw_this_away();
        let sBodySakhti = JSON.stringify(oBodySakhti); //, null, 1);
        sBodySakhti = sBodySakhti.replaceAll("},\"", "},\n\"")
        sBodySakhti = "let oSakhti = " + sBodySakhti + ";";
        sBodySakhti = sBodySakhti.split("}};").join("}\n};\n");
        sBodySakhti = sBodySakhti.split("oSakhti = {").join("oSakhti = {\n");
        pywriter.save("farsiVocab", sFileNameSakhti, sBodySakhti, this.saveCallbackMethod());
    },
    migrateSakhti_one_time_then_throw_this_away: function() {
        let oSakhtiNew = {};
        for (sVocabKey in this.dict) {
            let oS = sakhtBase.dataOo[sVocabKey];
            let oWord = this.dict[sVocabKey];
            oSakhtiNew[oWord.vNewId] = oS;
        }
        return oSakhtiNew;
    },
    saveCallbackMethod: function() {
        console.log("saved data/oVocab.js")
    },
    parseJson: function() {
        let oOut = {};
        let iMaxIdFound = -1;
        for (vKey in oVocab) {
            let oLine = oVocab[vKey];
            this.updateMeta(oLine, vKey);
            oOut[vKey] = oLine;
            let iKey = parseInt(vKey);
            iMaxIdFound = Math.max(iKey, iMaxIdFound);
        }
        this.iMaxIdFound = iMaxIdFound;
        return oOut;
    },
    updateMeta: function(oWord, vKey=null) {
        if (vKey === null) {
            // ix can only be missing if refreshing metadata.
            vKey = oWord.meta.iForeignKey;
        }
        let oSakhtiInfo = sakhtBase.getSakhtiByKey("" + vKey);
        let iKey = parseInt(vKey);
        oWord.meta = {
            iForeignKey: iKey, // Was ixOrig
            sSortForeignKey: "" + (iKey / 10000),
            sSortP: charTamer.plainAlpha(oWord.sP).toLowerCase(),
            sSortE: charTamer.plainAlpha(oWord.sE).toLowerCase(),
            sHtmlP: this.starsAndMarkupToHtml(oWord.sP),
            sHtmlE: this.starsAndMarkupToHtml(oWord.sE),
            // Give it a high ranking, so it shows at the top.
            sSortStar: (oWord.hasOwnProperty("aiStar") && (oWord.aiStar.includes(vocab.userSettings.iIdStarCurr) ?  1 : 0)),
            sSortSakhti: ((oSakhtiInfo.sakhti === 0 ? 1 : (oSakhtiInfo.sakhti + 100)) * 10000) + iKey
        };
    },
    /*
    parseRaw: function() {
        let oDictOut = {};
        let asLines = vocabFarsiRaw.split("\n");
        for (let ix = 0; ix < asLines.length; ix++) {
            //console.log(asLines[ix]);
            let oWord = this.toWord(asLines[ix]);
            if (!oWord) {
                continue;
            }
            oWord.key = oWord.p.key.toLowerCase().split("?").join("").split("\"").join("&quot;");
            if (oDictOut.hasOwnProperty(oWord.p.key)) {
                let iIncrement = 1;
                while (oDictOut.hasOwnProperty(oWord.key)) {
                    // Look for the key already in the list.
                    // Keep trying new keys until it is not already there.
                    //c onsole.error("trying to set " + oWord.p.key + " again.");
                    oWord.key = (oWord.p.key + "__" + iIncrement).toLowerCase();
                    iIncrement++;
                }
            }
            //oWord.sForeignKey = sForeignKey
            //let oSakhtiInfo = sakhtBase.getSakhtiByKey(sForeignKey);
            */
            /*
            oWord.meta = {
                ixOrig: ix,
                sSortIxOrig: "" + (ix / 10000),
                sSortP: charTamer.plainAlpha(oWord.p.contextText).toLowerCase(),
                sSortE: charTamer.plainAlpha(oWord.e.contextText).toLowerCase(),
                sSortStar: (oWord.hasOwnProperty("aiStar") && (oWord.aiStar.includes(vocab.userSettings.iIdStarCurr) ?  1 : 0)),
                sSortSakhti: ((oSakhtiInfo.sakhti === 0 ? 1 : (oSakhtiInfo.sakhti + 100)) * 10000) + ix
            };
            */
            /*
            oWord.meta = this.generateMetaData(oWord, ix);
            //oWord.key = sForeignKey;
            oDictOut[oWord.key] = oWord;
        }
        return oDictOut;
    },
    */
    /*
    generateMetaData: function(oWord) {
        let oSakhtiInfo = sakhtBase.getSakhtiByKey(oWord.meta.ixOrig);
//        if (ix === null) {
//            // ix can only be missing if refreshing metadata.
//            ix = oWord.meta.ixOrig;
//        }
        return {
            ixOrig: ix,
            sSortIxOrig: "" + (ix / 10000),
            sSortP: charTamer.plainAlpha(oWord.p.contextText).toLowerCase(),
            sSortE: charTamer.plainAlpha(oWord.e.contextText).toLowerCase(),
            sSortStar: (oWord.hasOwnProperty("aiStar") && (oWord.aiStar.includes(vocab.userSettings.iIdStarCurr) ?  1 : 0)),
            sSortSakhti: ((oSakhtiInfo.sakhti === 0 ? 1 : (oSakhtiInfo.sakhti + 100)) * 10000) + ix
        };
    },
    */
    initList: function() {
        this.list = [];
        for (let sKey in this.dict) {
            this.dict[sKey].meta.ixInList = this.list.length;
            this.list.push(this.dict[sKey]);
        }
    },
    /*
    toWord: function(sLine) {
        sLine = charTamer.toNice(sLine); // sLine.trim().split("'").join("~").split("\"").join("#");
        if ((sLine == "") || (sLine.startsWith("#"))) {
            return null;
        }
        let asLine = sLine
            //.replaceAll(/(,[ \t]{0,}|,? {4,})/gi, ",")
            .replaceAll(/,*[ ]{3,}/gi, "\t")
            .split("\t");
        return {
            p: this.toMot(asLine[0]),
            e: this.toMot(asLine[1])
        }
    },
    */
    starsAndMarkupToHtml: function(sRaw) {
        /*
        sRaw = charTamer.toNaughty(sRaw.trim());
        let as = sRaw.split("*");
        if (as.length < 3) {
            return sRaw;
        }
        return as[0] + "<span class=\"vocabKeyword\">" + as[1] + "</span>" + as[2] + "";
        */
        return charTamer.toNaughty(sRaw.trim());
    },
    /*
    toMot: function(sMotRaw="") {
        let oOut = {};
        oOut.contextText = sMotRaw;
        sMotRaw = sMotRaw.trim();
        let as = sMotRaw.split("*");
        if (as.length < 3) {
            oOut.key = as[0];
            oOut.contextHtml = "<b class=\"context\">" + charTamer.toNaughty(as[0]) + "</b>";
        } else {
            oOut.key = as[1];
            oOut.contextHtml = as[0] + "<b class=\"context\">" + charTamer.toNaughty(as[1]) + "</b>" + charTamer.toNaughty(as[2]);
        }
        return oOut;
    },
    */
    vocabToHtml: function() {
        let sOut = "<table id=\"vocab\">";
        let sStarIcon = (this.filter === null) ? "&star;" : "&starf;";
        sOut += "<thead><tr>"
            + "<td id=\"sSortForeignKey\" class=\"colSorter colNarrow\" onclick=\"vocab.sortAndRenderTable(this);\">#</td>"
            + "<td id=\"sSortE\" class=\"colSorter\" onclick=\"vocab.sortAndRenderTable(this);\">engelisi</td>"
            + "<td id=\"sSortP\" class=\"colSorter\" onclick=\"vocab.sortAndRenderTable(this);\">farsi</td>"
            + "<td id=\"sSortResearch\" class=\"colSorter colNarrow\">&nbsp;</td>"
            + "<td id=\"sSortStar\" class=\"colSorter colNarrow\" onclick=\"vocab.toggleStarFilter(this);\">" + sStarIcon + "</td>"
            + "<td id=\"sSortSakhti\" class=\"colSorter\" onclick=\"vocab.sortAndRenderTable(this);\">sakhti</td>"
            + "</tr></thead>";
        sOut += "<tbody>";
        let iShownRows = 1;
        //let sOutWidth = "";
        let sWidestE = "";
        let sWidestP = "";
        for (let ix = 0; ix < this.list.length; ix++) {
            let oWord = this.list[ix];
            let oSakht = sakhtBase.getSakhtiByKey(oWord.meta.iForeignKey);
            /*
            sOutWidth += "<tr class='silent'>" // " + ix + "
                + "<td class=\"context colNarrow\">" + iShownRows++ + "</td>"
                + "<td class=\"context\">" + charTamer.toNaughty(oWord.e.contextHtml) + "</td>"
                + "<td class=\"context\">" + charTamer.toNaughty(oWord.p.contextHtml) + "</td>"
                + "<td class=\"context colNarrow\">" + sakhtBase.getResearchLink(oWord) + "</td>"
                + "<td class=\"context colNarrow\">" + sakhtBase.getStarHtml(oWord.key, oSakht) + "</td>"
                + "<td class=\"context\">" + sakhtBase.getIcon(oSakht) + "</td>"
                + "</tr>";
            */
            if (oWord.sE.length > sWidestE.length) {
                sWidestE = oWord.sE;
            }
            if (oWord.sP.length > sWidestP.length) {
                sWidestP = oWord.sP;
            }
            if (this.filter !== null) {
                if (!oSakht.hasOwnProperty("aiStar") || (!oSakht.aiStar.includes(vocab.userSettings.iIdStarCurr))) {
                    continue;
                }
            }
//debugger;
            sOut += "<tr onclick='vocab.doRowClick(this);' id='tr" + (ix + 1) + "' data-key='" + oWord.meta.iForeignKey + "'>" // " + ix + "
                + "<td class=\"context colNarrow\">" + iShownRows++ + "</td>"
                + "<td class=\"context\" contenteditable=\'false\' ondblclick=\"tdEditor.edit(this);\" role=\"sE\">" + oWord.meta.sHtmlE + "</td>"
                + "<td class=\"context\" contenteditable=\'false\' ondblclick=\"tdEditor.edit(this);\" role=\"sP\">" + oWord.meta.sHtmlP + "</td>"
                + "<td class=\"context colNarrow microMenu\">" + sakhtBase.getResearchLink(oWord) + "</td>"
                + "<td class=\"context colNarrow\">" + sakhtBase.getStarHtml(oWord.meta.iForeignKey, oSakht) + "</td>"
                + "<td class=\"context\">" + sakhtBase.getIcon(oSakht) + "</td>"
                + "</tr>";
        }
        sOut += "<tr class='silent'><td class=\"context colNarrow\">&nbsp;</td><td>"
            + sWidestE + "</td><td>"
            + sWidestP + "</td><td class=\"context colNarrow\">&nbsp;</td><td class=\"context colNarrow\">&nbsp;</td><td class=\"context colNarrow\">&nbsp;</td></tr>";
        sOut += "</tbody></table>";
        return sOut;
    },
    sortAndRenderTable: function (uiSrcOrStringId) {
        let sSortField = uiSrcOrStringId;
        if (typeof uiSrcOrStringId !== "string") {
            sSortField = uiSrcOrStringId.id;
        }
        if (sSortField === this.sLastSortField) {
            this.list.reverse();
        } else {
            this.list.sort((a, b) => (a.meta[sSortField] > b.meta[sSortField] ? 1 : -1));
        }
        this.sLastSortField = sSortField;
        this.renderVocabTable();
        this.updateUserSetting("lastSort", sSortField);
    },
    renderButtonRibbon: function () {
        this.uiButtonRibbon = document.querySelector("#buttonRibbon");
        let oOptionBarSettingsTestMode = {
            sOptionBarId: "uiOptBarTestMode",
            aoOptions: [{sId: "test", sLabel:"Test"}, {sId: "read", sLabel:"Read"}],
            sFieldToUseAsValue: "sId",
            sFieldToUseAsLabel: "sLabel",
            vValueDefault: vocab.userSettings.testMode,
            sOnClick: "vocab.setTestMode(this);"
        };
        let sButtons = ""
            + "<div id=\"miniBarGraphContainer\" class=\"buttonRibbonElement\"></div>"
            + this.getAddNewHtml()
            + this.getModalVerbToBeHtml()
            + this.getStudyTimerDisplayHtml()
            // + timeBar.getHtml() nothing wrong with this, but was not being used.
            + "<div id=\"menuContainer\" class=\"optionBarRow\"></div>"
            + utilCustomGuiElements.generateOptionBar(oOptionBarSettingsTestMode)
            + this.getRefreshAllHtml()
            ;
        this.uiButtonRibbon.innerHTML = sButtons;
        miniBarGraph.init("miniBarGraphContainer").render();
    },
    getRefreshAllHtml: function () {
        let sOut = "<div id=\"refreshAllWrapper\" class=\"buttonRibbonElement\" onclick=\"vocab.refreshVocabTable();\">";
        sOut += "<div id=\"studyTimerElapsedDisplay\" class=\"value\">";
        sOut += "<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#ffffff\" stroke-width=\"1,8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-label=\"Refresh\">";
        sOut += "<path d=\"M21 12a9 9 0 1 1-2.64-6.36\" />";
        sOut += "<polyline points=\"21 3 21 9 15 9\" />";
        sOut += "</svg>";
        sOut += "</div>";
        sOut += "</div>";
        return sOut;
    },
    getAddNewHtml: function () {
        let sOut = "<div id=\"addNewWrapper\" class=\"buttonRibbonElement\" onclick=\"tdEditor.addNew();\">";
        sOut += "<svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#ffffff\" stroke-width=\"1,8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-label=\"Refresh\">";
        sOut += "<polyline points=\"2 12 22 12 12 12 12 2 12 22\" />";
        sOut += "</svg>";
        sOut += "</div>";
        return sOut;
    },
    getModalVerbToBeHtml: function () {
        let sOut = "<div id=\"btnVerbTableToBeInformal\" class=\"buttonRibbonElement\" onclick=\"modalVerb.show();\">";
        sOut += "ToBe";
        sOut += "</div>";
        return sOut;
    },
    getStudyTimerDisplayHtml: function () {
        let sOut = "<div id=\"studyTimerWrapper\" class=\"buttonRibbonElement\">";
        sOut += "<div id=\"studyTimerElapsedDisplay\" class=\"value\">0</div>";
        sOut += "</div>";
        return sOut;
    },
    renderVocabTable: function () {
        this.uiVocab = document.querySelector("#vocabWrapper");
        this.uiVocab.innerHTML = this.vocabToHtml();
    },
    refreshVocabTable: function () {
        const sSortField = this.sLastSortField;
        this.sLastSortField = "fakeToForceSort";
        this.sortAndRenderTable(sSortField);
        this.ixFocus = -1; // Blur current.
    },
    doRowClick: function(oRow) {
        studyTimer.bump();
        let tbl = document.querySelector("table#vocab");
        let atr = tbl.querySelectorAll("tr");
        let isFound = false;
        let sOpacity = "1.0";
        let sOpacityAfterCurrent = (this.userSettings.testMode === "test") ? "0.0" : "1.0";
        let ixRowClicked = parseInt(oRow.id.split("tr")[1]);
        this.ixFocus = ixRowClicked;
        for (let ixTr = 0; ixTr < atr.length; ixTr++) {
            let atd = atr[ixTr].querySelectorAll("td");
            atd[this.iColHiddenForGuess].style.opacity = sOpacity;
            if (this.userSettings.testMode === "test") {
                this.testState.showHideAnswer();
                this.testState.reset();
            }
            if (!isFound) {
                if (atr[ixTr] === oRow) {
                    if (this.rowFocus != null) {
                        this.rowFocus.style.backgroundColor = "inherit";
                    }
                    oRow.style.backgroundColor = "#FFF2";
                    this.rowFocus = oRow;
                    isFound = true;
                    sOpacity = sOpacityAfterCurrent;
                }
            }
        }
    },
    next: function(iDist) {
        //console.log("vocab.next(iDist:" + iDist + ")");
        this.ixFocus += iDist;
        if ((this.ixFocus < 0) || (this.ixFocus === vocab.list.length) || iGetNextTrAttempts >= iGetNextTrAttemptsMax) {
            this.ixFocus = 0;
            iGetNextTrAttempts = 0;
            if (vocab.userSettings.testMode === "test") {
                this.testState.phase = "tell";
                this.testState.next();
            }
            return;
        }
        let trNext = document.querySelector("#tr" + this.ixFocus);
        if (trNext === null) {
            //DO NOT DELETE: console.log("could not find #tr" + this.ixFocus + " attempt " + iGetNextTrAttempts);
            iGetNextTrAttempts++;
            vocab.next(iDist);
        } else {
            if (iDist > 0) {
                // To refresh, iDist = 0 is used. Do not scroll.
                this.scrollToWindowY(trNext);
            }
            this.doRowClick(trNext)
            iGetNextTrAttempts = 0;
        }
    },
    scrollToWindowY: function(trNext) {
        let iPosY = this.howFarIsElementScrolledOffScreen(trNext);
        if (iPosY === 0) {
            return;
        }
        window.scrollTo({
            top: iPosY + window.scrollY,
            left: 0,
            behavior: 'smooth'
        });
    },
    howFarIsElementScrolledOffScreen: function(element) {
        if (!element) {
            return 0;
        }
        const rect = element.getBoundingClientRect();
        // Check if the element is completely outside the viewport bounds
        const isOffTop = rect.top < 20;
        const isOffBottom = (rect.bottom + 20) > window.innerHeight;
        if (isOffTop) {
            return -40;
        } else if (isOffBottom) {
            return 40;
        }
        return 0;
    },
    incrementSakhti: function(iSakht) {
        if (iSakht === 0) {
            return;
        }
        let trCurrent = document.querySelector("#tr" + this.ixFocus);
        if (trCurrent === null) {
            console.log("no current tr");
            return;
        }
        let sKey = trCurrent.getAttribute("data-key");
        if (!sakhtBase.dataOo.hasOwnProperty(sKey)) {
            sakhtBase.dataOo[sKey] = {sakhti: iSakht};
        } else {
            sakhtBase.dataOo[sKey].sakhti += iSakht;
            iSakht = sakhtBase.dataOo[sKey].sakhti;
        }
        // Update the meta
        let oWord = vocab.dict[sKey];
        this.updateMeta(oWord);
        sakhtBase.save();
        trCurrent.querySelector("div.sakhti").style = sakhtBase.getCssForStrength(iSakht);
        trCurrent.querySelector("div.sakhti").innerHTML = sakhtBase.prettyStrength(iSakht);
        trCurrent.querySelector("div.sakhti").style.outlineWidth = "3px";
        setTimeout(() => {
            trCurrent.querySelector("div.sakhti").style.outlineWidth = "0px";
        }, 100);
    },
    setTestMode: function(uiSrc) {
        let sValueNew = uiSrc.getAttribute("data-value");
        this.updateUserSetting("testMode", sValueNew);
        this.next(0); // Just triggers refresh. No navigation because val is 0.
        console.log("setTestMode -> " + sValueNew);
        if (sValueNew === "test") {
            this.ixFocus = 0;
            this.testState.phase = "tell";
            this.testState.next();
            topPeepMessage.show();
        } else {
            this.testState.reset();
        }
    },
    toggleStarFilter: function(uiSrc) {
        if (vocab.filter === null) {
            vocab.filter = {};
        } else {
            vocab.filter = null;
        }
        this.updateUserSetting("oFilter", vocab.filter);
        vocab.renderVocabTable();
        studyTimer.bump();
    }
}
const sakhtBase = {
    debounceTimeoutId: null,
    dataOo: {},
    init: function() {
        this.dataOo = oSakhti;
        for (let sKey in this.dataOo) {
            if (this.dataOo[sKey].hasOwnProperty("star")) {
                this.dataOo[sKey].aiStar = [this.dataOo[sKey].star];
                delete this.dataOo[sKey].star;
            }
        }
    },
    doClickOptionBarGroop: function(uiSrc) {
        console.log(uiSrc.getAttribute("data-id"));
        vocab.updateUserSetting("iIdStarCurr", parseInt(uiSrc.getAttribute("data-id")));
        vocab.renderVocabTable();
    },
    save: function() {
        // If the user makes a change, keep buffering until
        // user pauses for more than 800 milliseconds.
        clearTimeout(sakhtBase.debounceTimeoutId);
        sakhtBase.debounceTimeoutId = setTimeout(() => {
            sakhtBase.save_debounced()
        }, 800);
    },
    save_debounced: function() {
        let sFileName = "data/oSakhti.js"
        let sBody = JSON.stringify(this.dataOo); //, null, 1);
        sBody = sBody
            .split("},\"").join("},\n\"")
            .split(" = {").join(" = {\n")
            ;
        sBody = "let oSakhti = " + sBody;
        sBody += ";";
        sBody = sBody.split(" = {").join(" = {\n")
        sBody = sBody.split("}};").join("}\n};\n")
        pywriter.save("farsiVocab", sFileName, sBody, sakhtBase.callbackMethod());
    },
    callbackMethod: function() {
        // For future use.
    },
    getSakhtiByKey: function(sKey, vDefault) {
        if (!this.dataOo.hasOwnProperty(sKey)) {
            //if (vDefault != null) {
            if (typeof vDefault === "undefined") {
                return {sakhti: 0};
            } else {
                return vDefault;
            }
        }
        return this.dataOo[sKey];
    },
    getResearchLink: function(oWord) {
        let sTerm = charTamer.urlEncode(oWord.sP);
        let sOut = "";
//        sOut += "<a href=\"https://www.google.com/search?q=literal+translation+of+%22" + sTerm + "%22+in+farsi\"";
//        sOut += " target=\"farsiResearch\" class=\"tableCellLinkIcon\" onclick=\"this.blur()\">";
        sOut += "<img src=\"img/icnLupe.svg\" style=\"width:17px;\" onclick=\"microMenuManager.open(this);\">";
//        sOut += "</a>"
        return sOut;
    },
    getStarHtml: function(sKey, oSakhtiInfo) {
        let sStar = "&star;";
        let sCss = "off";
        let iStarCountOver = 0;
        if (oSakhtiInfo.hasOwnProperty("aiStar")) {
            iStarCountOver = oSakhtiInfo.aiStar.length;
            if (oSakhtiInfo.aiStar.includes(vocab.userSettings.iIdStarCurr)) {
                // In the current list.
                sStar = "&starf;";
                sCss = "on";
                if (iStarCountOver < 2) {
                    iStarCountOver = 0;
                }
            } else {
                // This is in a list, but not the current list.
                // Fill the star, but greyed out.
                sStar = "&starf;";
            }
            if (oSakhtiInfo.aiStar.includes(0)) {
                sCss += " flagged";
            }
        }
        let sOut = "<div role=\"star\" onclick=\"sakhtBase.doStarClick(\'" + sKey + "\', this);\" class=\"" + sCss + "\">";
        sOut += sStar + "</div>";
        if (iStarCountOver != 0) {
            sOut += "<div class=\"starCount\">" + iStarCountOver;
            sOut += "<div class=\"starCountList\">";
            let sSep = "";
            for (let ixStar = 0; ixStar < oSakhtiInfo.aiStar.length; ixStar++) {
                sOut += sSep + vocab.dictGroops[oSakhtiInfo.aiStar[ixStar]].sLabel;
                sSep = "<br/>";
            }
            sOut += "</div>";
            sOut += "</div>";
        }
        return sOut;
    },
    doStarClickFromKeyEvent: function() {
        if (vocab.rowFocus === null) {
            return;
        }
        let trCurr = vocab.rowFocus;
        let sDataKey = trCurr.getAttribute("data-key");
        let uiStar = trCurr.querySelector("[role=star]");
        this.doStarClick(sDataKey, uiStar);
    },
    toggleFlag: function(sKey, uiStar) {
        let iStarReal = vocab.userSettings.iIdStarCurr;
        vocab.userSettings.iIdStarCurr = 0; // 0 === Flag
        this.doStarClick(sKey, uiStar);
        vocab.userSettings.iIdStarCurr = iStarReal;
        this.redrawStarIcon(sKey, uiStar);
    },
    redrawStarIcon: function(sKey, uiStar) {
        let oSakht = this.getSakhtiByKey(sKey);
        let sHtm = sakhtBase.getStarHtml(sKey, oSakht)
        uiStar.parentElement.innerHTML = sHtm
    },
    doStarClick: function(sKey, uiStar) {
        let oWord = this.getSakhtiByKey(sKey, null);
        if (oWord === null) {
            // Do that again, but get a blank object.
            oWord = this.getSakhtiByKey(sKey);
            this.dataOo[sKey] = oWord;
            // Get it from the dict.
            oWord = this.getSakhtiByKey(sKey);
        }
        if ((oWord.hasOwnProperty("aiStar")) && (oWord.aiStar.includes(vocab.userSettings.iIdStarCurr))) {
            // Currently turned on.
            oWord.aiStar = utilJson.removeInteger(oWord.aiStar, vocab.userSettings.iIdStarCurr);
            if (oWord.aiStar.length === 0) {
                delete oWord.aiStar;
            }
            uiStar.innerHTML = "&star;";
            uiStar.className = "off";
        } else {
            if (oWord.hasOwnProperty("aiStar")) {
                oWord.aiStar.push(vocab.userSettings.iIdStarCurr);
            } else {
                oWord.aiStar = [vocab.userSettings.iIdStarCurr];
            }
            uiStar.innerHTML = "&starf;";
            uiStar.className = "on";
        }
        this.save();
    },
    getIcon: function(oSakhtiInfo) {
        let iStrength = oSakhtiInfo.sakhti;
        let sCss = this.getCssForStrength(iStrength);
        let sStrength = this.prettyStrength(iStrength);
        return "<div class=\"sakhti\" style=\"" + sCss + "\">" + sStrength + "</div>";
    },
    prettyStrength: function(iStrength) {
        return (iStrength < 0 ? "<i>&ndash;</i>" : "") + Math.abs(iStrength) + (iStrength < 0 ? "&nbsp; &nbsp;" : "");
    },
    getCssForStrength: function(iStrength) {
        iStrength *= 1; // Make colors change faster;
        let sColorBg = "#F50";
        let sColorTxt = "#fff";
        if (iStrength !== 0) {
            let sStrength = Math.min(Math.abs(iStrength), 15).toString(16);
            sColorBg = "#" + (iStrength < 0 ? "0bd" : "F08") + sStrength;
            sColorTxt = "#FFF"; // + (iStrength >= 5 ? "000" : "fff");
        }
        return "color:" + sColorTxt + ";background-color:" + sColorBg + ";outline: 0px solid " + sColorBg + ";";
    },
    collectGarbage: function() {
        /*
        Keys are based on the farsi text.
        If the FA (farsi) text gets changed, a new key is created,
        and an EN orphan is left without a FA. This function looks for
        orphaned sakht items and removes them.
        */
        for (let sKey in this.dataOo) {
            if (!vocab.dict.hasOwnProperty(sKey)) {
                delete this.dataOo[sKey];
            }
        }
    }
}
function keyToSakhti(sEventKey) {
    let ix = asArrowKeys.indexOf(sEventKey);
    if (ix === -1) {
        return 0;
    } else if (ix === ARROW.RIGHT) {
        return 1;
    } else if (ix === ARROW.LEFT) {
        return -1;
    }
    return 0;
}
function keyToDistance(sEventKey) {
    let ix = asArrowKeys.indexOf(sEventKey);
    if (ix === -1) {
        return 0;
    } else if (ix === ARROW.UP) {
        return -1;
    } else if (ix === ARROW.DOWN) {
        return 1;
    } else {
        return 0;
    }
}
const charTamer = {
    data: [
        /* naughty, nice */
        ["\"",  "''"],
        //["\'",  "~"],
    ],
    dataNiceOnly: [
        /* naughty, nice */
        ["â",  "aa"],
        ["ā",  "aa"],
        ["•",  ""],
    ],
    toNice: function(sIn, isNice=true) {
        for (const [findText, replaceText] of this.data) {
            if (isNice) {
                sIn = sIn.replaceAll(findText, replaceText);
            } else {
                sIn = sIn.replaceAll(replaceText, findText);
            }
        }
        if (isNice) {
            for (const [findText, replaceText] of this.dataNiceOnly) {
                sIn = sIn.replaceAll(findText, replaceText);
            }
        }
        return sIn.trim();
    },
    toNaughty: function(sIn) {
        return this.toNice(sIn, false);
    },
    urlEncode: function(sIn) {
        return sIn.replaceAll(/\*/gi, "").replaceAll(/ {2,}/gi, " ").trim();
    },
    plainAlpha: function(sIn) {
        return sIn.replace(/[^a-zA-Z0-9]/g, '').trim();
    }
}
/*
// Works perfectly but is scrolling enough to say studying?
window.addEventListener('scroll', (event) => {
    studyTimer.bump();
});
*/
window.addEventListener('keydown', (event) => {
    if (tdEditor.isEditMode) {
        if ((event.key === "Enter") || (event.key === "Escape")) {
            event.preventDefault();
        }
        return;
    }
    if (keyToDistance(event.key) != 0) {
        event.preventDefault();
    } else if (event.key === " ") {
        event.preventDefault();
    }
});
window.addEventListener('keyup', (event) => {
    let isKeyEnter = (event.key === "Enter");
    let isKeyEscape = (event.key === "Escape");
    if (tdEditor.isEditMode) {
        if (isKeyEnter || isKeyEscape) {
            event.preventDefault();
            document.activeElement.blur(); // Forces save if changes.
            if (isKeyEscape) {
                tdEditor.isUserJustPressedCancel = true;
            }
        }
        return;
    }
    let iDist = keyToDistance(event.key);
    let iSakhtiChange = keyToSakhti(event.key);
    iSakhtiChange *= event.altKey ? 10 : 1;
    vocab.incrementSakhti(iSakhtiChange); // Before increment.
    if (iDist !== 0) {
        event.preventDefault();
        vocab.next(iDist);
    } else if (isKeyEscape) {
        vocab.ixFocus = -1;
        vocab.doRowClick({id:"tr0000"});
    } else if (event.key === " ") {
        event.preventDefault();
        sakhtBase.doStarClickFromKeyEvent();
    } else if (isKeyEnter) {
        event.preventDefault();
        if (vocab.userSettings.testMode === "test") {
            vocab.testState.next(event.altKey);
        } else {
            vocab.next(1);
        }
    }
});
const utilJson = {
    removeInteger: function(aiIn, iTarget) {
        return aiIn.filter(iCurr => iCurr !== iTarget);
    }
}
const utilCustomGuiElements = {
    ixId: 0,
    generateOptionBar: function(oSettings) {
        /*
        / Needs data like this: M = Mandatory, O = Optional.
        {
        sOptionBarId: "uiOptBarTestMode",                    M   Id of the ui element.       Make optional.
        aoOptions: [{sId: "one"}, {sId: "two"}],    M   List of options.
                                                        Can be any data, but must supply a field for
                                                        value, id, label.
        sFieldToUseAsValue: "sId",                  M   aoOptions.<field> for option.data-id.
                                                        If an id or label is not supplied, this is used.
        sFieldToUseAsId: "sId",                     O   aoOptions.<field> for option.data-id.
        sFieldToUseAsLabel: "sId",                  O   aoOptions.<field> for option's text.
        vValueDefault: vAnyValue,                   M   Value to set when page loads.           Make optional.
        sOnClick: "vocab.setTestMode(this);"        M   Function when clicked. Ui update is automatic.
        };
        /
        */
        // 1. Generiere die einzelnen optionBarTile HTML-Elemente
        // You must supply the sFieldToUseAsValue.
        if (!oSettings.hasOwnProperty("sFieldToUseAsLabel")) {
            oSettings.sFieldToUseAsLabel = oSettings.sFieldToUseAsValue;
        }
        if (!oSettings.hasOwnProperty("sFieldToUseAsId")) {
            oSettings.sFieldToUseAsId = oSettings.sFieldToUseAsValue;
        }
        const optionBarDivs = oSettings.aoOptions.map(oOption => {
            let sActive = (oOption[oSettings.sFieldToUseAsValue] === oSettings.vValueDefault) ? " active" : "";
            return `<div class="optionBarTile${sActive}" data-id="${oOption[oSettings.sFieldToUseAsId]}" data-value="${oOption[oSettings.sFieldToUseAsValue]}" onclick="utilCustomGuiElements.setOption(this);${oSettings.sOnClick}">${oOption[oSettings.sFieldToUseAsLabel]}</div>`;
        }).join('');
        // 2. Erzeuge den Container für die horizontale Reihe
        return `<div id="${oSettings.sOptionBarId}" class="optionBarRow">${optionBarDivs}</div>`;
    },
    setOption: function(uiSrc) {
        // turn all the other ones off etc.
        const row = uiSrc.parentElement;
        row.querySelectorAll('.optionBarTile').forEach(optionBar => {
            optionBar.classList.remove('active');
        });
        // Den angeklickten OptionBar visuell hervorheben
        uiSrc.classList.add('active');
    }
}
const soundManager = {
    /* sound: (new Audio('sound/deeDooX3.mp3')), */
    sound: (new Audio('sound/deeDooX1.mov')),
    play: function() {
        this.sound.play();
    }
}
const modalVerb = {
    ui: null,
    show: function(isShow=true) {
        if (this.ui === null) {
            this.ui = document.querySelector("#modalPosition");
        }
        if (!isShow) {
            this.ui.classList.remove("float");
        } else {
            this.ui.classList.add("float");
        }
    },
    hide: function() {
        this.show(false);
    }
}
const bulkImport = {
    isImportRunAndDataMigrated: false,
    asBulkImportNewlyImported: [],
    init: function() {
        if (oBulkImport.trim() === "") {
            return this;
        }
        oBulkImport = charTamer.toNice(oBulkImport);
        let asLinesAll = oBulkImport.split("\n");
        iBulkImportDefaultSakhti = Math.abs(iBulkImportDefaultSakhti) * -1;
        for (let ix = 0; ix < asLinesAll.length; ix++) {
            let sLine = asLinesAll[ix].trim();
            if (sLine.length === 0) {
                continue;
            }
            let asLine = [];
            if (sLine.indexOf("|") != -1) {
                asLine = sLine.split("|");
            } else {
                sLine = sLine.replaceAll(/[ ]{3,}/g, "|");
                asLine = sLine.split("|");
            }
            if (asLine.length < 2) {
                asLine.push("no translation");
            }
            asLine[0] = asLine[0].trim().toLowerCase();
            asLine[1] = asLine[1].trim().toLowerCase().replace(/\bi\b/g, 'I');
            let oNew = {
                sP: asLine[0],
                sE: asLine[1]
            }
            vocab.iMaxIdFound++;
            let iNewId = vocab.iMaxIdFound;
            if (!sakhtBase.dataOo.hasOwnProperty("" + iNewId)) {
                sakhtBase.dataOo["" + iNewId] = {sakhti: iBulkImportDefaultSakhti};
            }
            vocab.updateMeta(oNew, iNewId);
            //oNew.meta;
            vocab.dict[iNewId] = oNew;
debugger;
            this.isImportRunAndDataMigrated = true;
            this.asBulkImportNewlyImported.push(iNewId);
        }
        return this;
    },
    resetImport: function() {
        let sFileName = "data/oBulkImport.js";
        let sBody = "let iBulkImportDefaultSakhti = " + iBulkImportDefaultSakhti + ";\nlet oBulkImport = `\n\n\n`;";
        pywriter.save("farsiVocab", sFileName, sBody, this.saveCallbackMethod());
        this.isImportRunAndDataMigrated = false;
        this.asBulkImportNewlyImported = [];
    },
    saveCallbackMethod: function(){}
}
const tdEditor = {
    isEditMode: false,
    isUserJustPressedCancel: false,
    edit: function(tdSrc) {
        studyTimer.bump();
        tdSrc.setAttribute("contenteditable", true);
        let trParent = tdSrc.closest("tr");
        tdSrc.setAttribute("onblur", "tdEditor.releaseTd(this)");
        tdSrc.focus();
        tdSrc.style.opacity = "1.0";
        this.isEditMode = true; // Sets logic to get ready for a save.
        this.isUserJustPressedCancel = false; // Lets user escape from saving.
    },
    deleteTr: function(sForeignKey) {
        // No need to test for this.isUserJustPressedCancel because confirm used.
        if (!confirm("Permanently delete this row?")) {
            return;
        }
        let td = document.querySelector("tr[data-key=\'" + sForeignKey + "\']");
        td.remove();
        delete vocab.dict[sForeignKey];
        this.doAfterDataChange();
    },
    releaseTd: function(elTd) {
        studyTimer.bump();
        let trParent = elTd.closest("tr");
        if (trParent.id === "tr0") {
            // tr0 is used to create new rows.
            // Branch off to that logic. Return.
            setTimeout(function() {
                // Important timeout allows switching
                // between editable fields.
                tdEditor.releaseNewTr(trParent);
            }, 100);
            return;
        }
        // Turn off UI.
        elTd.setAttribute("contenteditable", false);
        elTd.removeAttribute("onblur");
        this.isEditMode = false;
        // Get parent and find the row in the data.
        let sId = trParent.getAttribute("data-key");
        let oDatum = vocab.dict[sId];
        let sFieldNameChanged = elTd.getAttribute("role");
        let sWas = oDatum[sFieldNameChanged];
        if (this.isUserJustPressedCancel) {
            // Reset the field to what it was.
            elTd.innerText = sWas;
        } else {
            // Make the value nice:
            let sIs = charTamer.toNice(elTd.innerText.trim());
            elTd.innerText = sIs;
            //console.log(JSON.stringify(oDatum, null, 2));
            if (sWas != sIs) {
                oDatum[sFieldNameChanged] = sIs;
                if ((oDatum.sE + oDatum.sP).trim() === "") {
                    console.log("values blank. Delete");
                    this.deleteTr(sId);
                } else {
                    console.log("changed " + sFieldNameChanged + "\nwas: |" + sWas + "|\n-is: |" + sIs + "|");
                    //console.log(JSON.stringify(oDatum, null, 2));
                    vocab.save();
                }
            } else {
                console.log("no change to " + sFieldNameChanged + ":\nwas: |" + sWas + "|\n-is: |" + sIs + "|");
//                if ((sTdE + sTdE).trim() === "") {
//                    console.log("values blank. Delete");
//                    this.deleteTr(sId);
//                }
            }
        }
        this.cleanup();
    },
    releaseNewTr: function(trParent) {
        // This is called when adding a new row.
        // Rows are added atomically with {id, sE, sP}.
        // If the row is not wanted, the row is simply removed. The data
        // has not been touched at this point.
        if (this.isUserJustPressedCancel) {
            alert("not saved.");
            trParent.remove();
            return;
        }
        const uiFocus = document.activeElement;
console.log(uiFocus.id + " ------------");
        if (uiFocus.parentElement.id === "tr0") {
            // Still editing.
            return;
        }
        let sTdE = trParent.querySelector("td[role=\'sE\']").innerText;
        let sTdP = trParent.querySelector("td[role=\'sP\']").innerText;
        if ((sTdE + sTdE).trim() === "") {
console.log(uiFocus.id + " ------------ this.isUserJustPressedCancel::" + this.isUserJustPressedCancel);
            trParent.remove();
            return;
        }
        let vKeyNew = "" + (vocab.iMaxIdFound + 1);
        let oLineNew = {
            sE: sTdE,
            sP: sTdP
        };
        vocab.dict[vKeyNew] = oLineNew;
        vocab.updateMeta(oLineNew, vKeyNew);
        this.doAfterDataChange();
        trParent.remove();
        this.cleanup();
    },
    cleanup: function() {
        this.isEditMode = false;
    },
    doAfterDataChange: function() {
        vocab.save_debounced();
        vocab.initList();
        vocab.refreshVocabTable();
    },
    addNew: function() {
        //const tbody = document.querySelector("#myTable tbody");
        //if (this.isEditMode) {
        //    return;
        //}
        let tableVocabBody = document.querySelector("table#vocab tbody");
        let uiNewRow = tableVocabBody.querySelector("tr#tr0");
        if (uiNewRow != null) {
            return;
        }
        const rowHTML = `
            <tr id="tr0" data-key="null">
                <td class="context colNarrow">0</td>
                <td class="context" contenteditable="true" role="sE"></td>
                <td class="context" contenteditable="true" role="sP"></td>
                <td class="context colNarrow microMenu">&nbsp;</td>
                <td class="context colNarrow">&nbsp;</td>
                <td class="context"><div class="sakhti" style="color: #727272;background-color: #3a4451;">0</div></td>
            </tr>
        `;
        tableVocabBody.insertAdjacentHTML("afterbegin", rowHTML);
        // 1)  set up the Persian field, including onblur.
        uiNewTdP = tableVocabBody.querySelector("tr#tr0 td[role=\'sP\']");
        tdEditor.edit(uiNewTdP);
        // 2) Switch to the English field. Onblur will also be set to Persian
        uiNewTdE = tableVocabBody.querySelector("tr#tr0 td[role=\'sE\']");
        tdEditor.edit(uiNewTdE);
    }
}

const topPeepMessage = {
    ui: null,
    init: function() {
        this.ui = document.querySelector('aside#prompt');
    },
    show: function() {
        if (!vocab.testState.isEnterKeyMessageAlreadyShown) {
            topPeepMessage.ui.classList.add('onScreen');
            setTimeout(() => {
                topPeepMessage.ui.classList.remove('onScreen');
            }, 1000);
            vocab.testState.isEnterKeyMessageAlreadyShown = true;
        }
    }
};
document.addEventListener('DOMContentLoaded', function () {
    sakhtBase.init();
    vocab.init();
    topPeepMessage.init();
    menuMaker.renderMenu('menuContainer', aoGroopData).setValue(vocab.userSettings.iIdStarCurr);
    studyTimer.init();
    microMenuManager.init(oMicroMenuData); // Initialize tiny menus for each row.
});
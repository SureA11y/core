/* SPDX-License-Identifier: MPL-2.0 */

'use strict';

/**
 * DOM helpers used by checks (ctx.helpers).
 *
 * Kernel philosophy (A11yCore helpers contract)
 * ---------------------------------------------
 * These helpers exist to keep checks:
 * - **Atomic** (checks decide outcomes; helpers provide facts),
 * - **Deterministic** (no randomness, time, locale, or non-deterministic iteration),
 * - **Serializable** (inlined into generated core.js; no Node-only APIs),
 * - **Standards-aligned** (helpers are mechanism-aware where requirements depend on element/type).
 *
 * Design principles:
 * 1) Helpers return **structured "Info" objects** (facts + mechanism + flags), not verdicts.
 *    - Rules produce outcomes: pass/fail/cantTell/notApplicable.
 * 2) Prefer **mechanism-first** semantics:
 *    - Example: <img> requires an `alt` attribute (even if aria-label exists). Helpers surface that:
 *      `{ present:false, flags:['name-present-but-alt-missing'] }` when `alt` is missing.
 * 3) Keep "kernel" helpers small, stable, and reusable across domains. If/when domain helpers emerge
 *    (tables/media/forms), they should build on these kernel primitives.
 *
 * Kernel helpers included (A → F):
 * A) eligibility: isAccTreeEligible (existing), getEligibilityInfo (new)
 * B) name/description: getAccessibleNameInfo, getAccessibleDescriptionInfo (new)
 * C) text alternatives: getTextAlternativeInfo (new)
 * D) role/focusability: getRoleInfo, getFocusableInfo (new)
 * E) IDREF resolution: resolveIdRefs, getTextFromIdRefs (new)
 * F) selector/snippet: buildSelector/buildSimpleSelector/getOuterHtmlSnippet (existing)
 */

const { createSafeDom } = require('./safe-dom');
const { createContrastHelpers } = require('./contrast-helpers');
const { createAriaHelpers } = require('./aria-helpers');
const { readInternalsHook } = require('./internals-hook');
const { readListenerHook } = require('./listener-hook');
const { readLiveRegionHook } = require('./live-region-hook');

function normalizeSelectorList(value) {
  if (!value) return [];
  if (Array.isArray(value))
    return value
      .map((v) => {
        // A value that can't be text (an object without a prototype) is left out.
        try {
          return String(v);
        } catch {
          return '';
        }
      })
      .map((s) => s.trim())
      .filter(Boolean);
  if (typeof value === 'string') {
    // "#a,#b" or "#a, #b": a selector list, cut where CSS cuts it, at
    // commas outside parentheses, brackets and strings and not escaped,
    // so "img:not(.a, .b)" and '[title=","]' stay whole.
    const parts = [];
    let start = 0;
    let depth = 0;
    let quote = '';
    for (let i = 0; i < value.length; i++) {
      const ch = value[i];
      if (ch === '\\') i++;
      else if (quote) {
        if (ch === quote) quote = '';
      } else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === '(' || ch === '[') depth++;
      else if ((ch === ')' || ch === ']') && depth > 0) depth--;
      else if (ch === ',' && depth === 0) {
        parts.push(value.slice(start, i));
        start = i + 1;
      }
    }
    parts.push(value.slice(start));
    return parts.map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

/**
 * Names a value a caller passed where an option expected something else,
 * for the message that says so: `"3.0"`, `the number 2.1`, `an element
 * (<main>)`, `a NodeList`, `an array`, `a Date`, `an object`.
 */
function describeOptionValue(v) {
  if (v === null) return 'null';
  if (typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'number' || typeof v === 'bigint') return 'the number ' + String(v);
  if (typeof v === 'boolean') return String(v);
  if (typeof v === 'function') return 'a function';
  if (typeof v !== 'object') return 'a ' + typeof v;
  if (Array.isArray(v)) return 'an array';
  const tag = Object.prototype.toString.call(v).slice(8, -1);
  if (tag === 'Date') return 'a Date';
  if (tag === 'NodeList') return 'a NodeList';
  if (tag === 'HTMLCollection') return 'an HTMLCollection';
  const dom = createSafeDom();
  const nodeType = dom.nodeType(v);
  if (nodeType === 1 && typeof dom.localName(v) === 'string') {
    return 'an element (<' + dom.localName(v) + '>)';
  }
  if (typeof nodeType === 'number') return 'a DOM node';
  if ('include' in v || 'exclude' in v) return 'an { include, exclude } object';
  return 'an object';
}

/**
 * Resolves a raw contextSelector (string | string[] | null) to the
 * normalized selector value (`ctxSelector`) plus the actual root elements to
 * scan (`roots`, deduped, in resolution order). Extracted out of
 * dom-runner.js's runCore so frame-scan.js can discover which child
 * <iframe>/<frame> elements fall within the same scan scope, without
 * duplicating this resolution logic a second time.
 *
 * With no selector the whole document is the root. A selector the browser
 * cannot parse throws (`code: 'INVALID_CONTEXT_SELECTOR'`); a valid one that
 * matches nothing scans nothing. Either way the caller asked for a scope
 * the page doesn't have, and widening it to the whole document would report
 * on content they never asked about. `unmatchedSelectors` lists each selector
 * that matched no element, so a run can say so on its result.
 */
function resolveContextRoots(document, contextSelector) {
  const dom = createSafeDom();
  // Anything but a selector or an array of them is a mistake in the call
  // (an element, a NodeList, an { include, exclude } object), and reading
  // it as no scope would scan the whole page in its place.
  const invalid = (message) => {
    const err = new Error(message);
    err.code = 'INVALID_CONTEXT_SELECTOR';
    return err;
  };
  if (contextSelector != null && typeof contextSelector !== 'string') {
    if (!Array.isArray(contextSelector)) {
      const isScopeObject =
        typeof contextSelector === 'object' &&
        ('include' in contextSelector || 'exclude' in contextSelector);
      throw invalid(
        'contextSelector must be a CSS selector or an array of them, not ' +
          describeOptionValue(contextSelector) +
          '. ' +
          (isScopeObject
            ? 'Pass the selectors to include as contextSelector, and those to leave out as engineOptions.excludeSelectors.'
            : 'Pass a selector that matches it, such as "main".')
      );
    }
    contextSelector.forEach((s, i) => {
      if (typeof s !== 'string') {
        throw invalid(
          'contextSelector[' + i + '] must be a CSS selector, not ' + describeOptionValue(s) + '.'
        );
      }
    });
  }
  const ctxSelector = Array.isArray(contextSelector)
    ? (() => {
        const list = contextSelector.map((s) => s.trim()).filter(Boolean);
        return list.length ? list : null;
      })()
    : typeof contextSelector === 'string' && contextSelector.trim()
      ? contextSelector.trim()
      : null;

  if (!ctxSelector) {
    const whole =
      dom.documentElement(document) || dom.body(document) || dom.querySelector(document, 'html');
    return { ctxSelector, roots: whole ? [whole] : [], unmatchedSelectors: [] };
  }

  const selectorList = Array.isArray(ctxSelector) ? ctxSelector : [ctxSelector];
  const roots = [];
  const unmatchedSelectors = [];
  const seen = new Set();
  for (const sel of selectorList) {
    let matches;
    try {
      matches = dom.querySelectorAll(document, sel);
    } catch {
      const err = new Error('contextSelector: "' + sel + '" is not a valid CSS selector.');
      err.code = 'INVALID_CONTEXT_SELECTOR';
      err.selector = sel;
      throw err;
    }
    if (!matches.length) unmatchedSelectors.push(sel);
    for (const el of matches) {
      if (el && !seen.has(el)) {
        seen.add(el);
        roots.push(el);
      }
    }
  }

  return { ctxSelector, roots, unmatchedSelectors };
}

function createDomHelpers(opts) {
  const dom = createSafeDom();
  // <generated:language-subtags>
  const LANGUAGE_SUBTAGS =
    'aa aaa aab aac aad aae aaf aag aah aai aak aal aam aan aao aap aaq aas aat aau aav aaw aax aaz ab aba abb abc abd abe abf abg abh abi abj abl abm abn abo abp abq abr abs abt abu abv abw abx aby abz aca acb acd ace acf ach aci ack acl acm acn acp acq acr acs act acu acv acw acx acy acz ada adb add ade adf adg adh adi adj adl adn ado adp adq adr ads adt adu adw adx ady adz ae aea aeb aec aed aee aek ael aem aen aeq aer aes aeu aew aey aez af afa afb afd afe afg afh afi afk afn afo afp afs aft afu afz aga agb agc agd age agf agg agh agi agj agk agl agm agn ago agp agq agr ags agt agu agv agw agx agy agz aha ahb ahg ahh ahi ahk ahl ahm ahn aho ahp ahr ahs aht aia aib aic aid aie aif aig aih aii aij aik ail aim ain aio aip aiq air ais ait aiw aix aiy aja ajg aji ajn ajp ajs ajt aju ajw ajz ak akb akc akd ake akf akg akh aki akj akk akl akm ako akp akq akr aks akt aku akv akw akx aky akz ala alc ald ale alf alg alh ali alj alk all alm aln alo alp alq alr als alt alu alv alw alx aly alz am ama amb amc ame amf amg ami amj amk aml amm amn amo amp amq amr ams amt amu amv amw amx amy amz an ana anb anc and ane anf ang anh ani anj ank anl anm ann ano anp anq anr ans ant anu anv anw anx any anz aoa aob aoc aod aoe aof aog aoh aoi aoj aok aol aom aon aor aos aot aou aox aoz apa apb apc apd ape apf apg aph api apj apk apl apm apn apo app apq apr aps apt apu apv apw apx apy apz aqa aqc aqd aqg aqk aql aqm aqn aqp aqr aqt aqz ar arb arc ard are arh ari arj ark arl arn aro arp arq arr ars art aru arv arw arx ary arz as asa asb asc asd ase asf asg ash asi asj ask asl asn aso asp asq asr ass ast asu asv asw asx asy asz ata atb atc atd ate atg ath ati atj atk atl atm atn ato atp atq atr ats att atu atv atw atx aty atz aua aub auc aud aue auf aug auh aui auj auk aul aum aun auo aup auq aur aus aut auu auw aux auy auz av avb avd avi avk avl avm avn avo avs avt avu avv awa awb awc awd awe awg awh awi awk awm awn awo awr aws awt awu awv aww awx awy axb axe axg axk axl axm axx ay aya ayb ayc ayd aye ayg ayh ayi ayk ayl ayn ayo ayp ayq ayr ays ayt ayu ayx ayy ayz az aza azb azc azd azg azj azm azn azo azt azz ba baa bab bac bad bae baf bag bah bai baj bal ban bao bap bar bas bat bau bav baw bax bay baz bba bbb bbc bbd bbe bbf bbg bbh bbi bbj bbk bbl bbm bbn bbo bbp bbq bbr bbs bbt bbu bbv bbw bbx bby bbz bca bcb bcc bcd bce bcf bcg bch bci bcj bck bcl bcm bcn bco bcp bcq bcr bcs bct bcu bcv bcw bcy bcz bda bdb bdc bdd bde bdf bdg bdh bdi bdj bdk bdl bdm bdn bdo bdp bdq bdr bds bdt bdu bdv bdw bdx bdy bdz be bea beb bec bed bee bef beg beh bei bej bek bem beo bep beq ber bes bet beu bev bew bex bey bez bfa bfb bfc bfd bfe bff bfg bfh bfi bfj bfk bfl bfm bfn bfo bfp bfq bfr bfs bft bfu bfw bfx bfy bfz bg bga bgb bgc bgd bge bgf bgg bgi bgj bgk bgl bgm bgn bgo bgp bgq bgr bgs bgt bgu bgv bgw bgx bgy bgz bh bha bhb bhc bhd bhe bhf bhg bhh bhi bhj bhk bhl bhm bhn bho bhp bhq bhr bhs bht bhu bhv bhw bhx bhy bhz bi bia bib bic bid bie bif big bij bik bil bim bin bio bip biq bir bit biu biv biw bix biy biz bja bjb bjc bjd bje bjf bjg bjh bji bjj bjk bjl bjm bjn bjo bjp bjq bjr bjs bjt bju bjv bjw bjx bjy bjz bka bkb bkc bkd bkf bkg bkh bki bkj bkk bkl bkm bkn bko bkp bkq bkr bks bkt bku bkv bkw bkx bky bkz bla blb blc bld ble blf blg blh bli blj blk bll blm bln blo blp blq blr bls blt blv blw blx bly blz bm bma bmb bmc bmd bme bmf bmg bmh bmi bmj bmk bml bmm bmn bmo bmp bmq bmr bms bmt bmu bmv bmw bmx bmy bmz bn bna bnb bnc bnd bne bnf bng bni bnj bnk bnl bnm bnn bno bnp bnq bnr bns bnt bnu bnv bnw bnx bny bnz bo boa bob boe bof bog boh boi boj bok bol bom bon boo bop boq bor bot bou bov bow box boy boz bpa bpb bpc bpd bpe bpg bph bpi bpj bpk bpl bpm bpn bpo bpp bpq bpr bps bpt bpu bpv bpw bpx bpy bpz bqa bqb bqc bqd bqf bqg bqh bqi bqj bqk bql bqm bqn bqo bqp bqq bqr bqs bqt bqu bqv bqw bqx bqy bqz br bra brb brc brd brf brg brh bri brj brk brl brm brn bro brp brq brr brs brt bru brv brw brx bry brz bs bsa bsb bsc bse bsf bsg bsh bsi bsj bsk bsl bsm bsn bso bsp bsq bsr bss bst bsu bsv bsw bsx bsy bta btb btc btd bte btf btg bth bti btj btk btl btm btn bto btp btq btr bts btt btu btv btw btx bty btz bua bub buc bud bue buf bug buh bui buj buk bum bun buo bup buq bus but buu buv buw bux buy buz bva bvb bvc bvd bve bvf bvg bvh bvi bvj bvk bvl bvm bvn bvo bvp bvq bvr bvt bvu bvv bvw bvx bvy bvz bwa bwb bwc bwd bwe bwf bwg bwh bwi bwj bwk bwl bwm bwn bwo bwp bwq bwr bws bwt bwu bww bwx bwy bwz bxa bxb bxc bxd bxe bxf bxg bxh bxi bxj bxk bxl bxm bxn bxo bxp bxq bxr bxs bxu bxv bxw bxx bxz bya byb byc byd bye byf byg byh byi byj byk byl bym byn byo byp byq byr bys byt byv byw byx byy byz bza bzb bzc bzd bze bzf bzg bzh bzi bzj bzk bzl bzm bzn bzo bzp bzq bzr bzs bzt bzu bzv bzw bzx bzy bzz ca caa cab cac cad cae caf cag cah cai caj cak cal cam can cao cap caq car cas cau cav caw cax cay caz cba cbb cbc cbd cbe cbg cbh cbi cbj cbk cbl cbn cbo cbq cbr cbs cbt cbu cbv cbw cby cca ccc ccd cce ccg cch ccj ccl ccm ccn cco ccp ccq ccr ccs cda cdc cdd cde cdf cdg cdh cdi cdj cdm cdn cdo cdr cds cdy cdz ce cea ceb ceg cek cel cen cet cey cfa cfd cfg cfm cga cgc cgg cgk ch chb chc chd chf chg chh chj chk chl chm chn cho chp chq chr cht chw chx chy chz cia cib cic cid cie cih cik cim cin cip cir ciw ciy cja cje cjh cji cjk cjm cjn cjo cjp cjr cjs cjv cjy cka ckb ckh ckl ckm ckn cko ckq ckr cks ckt cku ckv ckx cky ckz cla clc cld cle clh cli clj clk cll clm clo cls clt clu clw cly cma cmc cme cmg cmi cmk cml cmm cmn cmo cmr cms cmt cna cnb cnc cng cnh cni cnk cnl cno cnp cnq cnr cns cnt cnu cnw cnx co coa cob coc cod coe cof cog coh coj cok col com con coo cop coq cot cou cov cow cox coy coz cpa cpb cpc cpe cpf cpg cpi cpn cpo cpp cps cpu cpx cpy cqd cqu cr cra crb crc crd crf crg crh cri crj crk crl crm crn cro crp crq crr crs crt crv crw crx cry crz cs csa csb csc csd cse csf csg csh csi csj csk csl csm csn cso csp csq csr css cst csu csv csw csx csy csz cta ctc ctd cte ctg cth ctl ctm ctn cto ctp cts ctt ctu cty ctz cu cua cub cuc cug cuh cui cuj cuk cul cum cuo cup cuq cur cus cut cuu cuv cuw cux cuy cv cvg cvn cwa cwb cwd cwe cwg cwt cxh cy cya cyb cyo czh czk czn czo czt da daa dac dad dae daf dag dah dai daj dak dal dam dao dap daq dar das dau dav daw dax day daz dba dbb dbd dbe dbf dbg dbi dbj dbl dbm dbn dbo dbp dbq dbr dbt dbu dbv dbw dby dcc dcr dda ddd dde ddg ddi ddj ddn ddo ddr dds ddw de dec ded dee def deg deh dei dek del dem den dep deq der des dev dez dga dgb dgc dgd dge dgg dgh dgi dgk dgl dgn dgo dgr dgs dgt dgu dgw dgx dgz dha dhd dhg dhi dhl dhm dhn dho dhr dhs dhu dhv dhw dhx dia dib dic did dif dig dih dii dij dik dil dim din dio dip diq dir dis dit diu diw dix diy diz dja djb djc djd dje djf dji djj djk djl djm djn djo djr dju djw dka dkg dkk dkl dkr dks dkx dlg dlk dlm dln dma dmb dmc dmd dme dmf dmg dmk dml dmm dmn dmo dmr dms dmu dmv dmw dmx dmy dna dnd dne dng dni dnj dnk dnn dno dnr dnt dnu dnv dnw dny doa dob doc doe dof doh doi dok dol don doo dop doq dor dos dot dov dow dox doy doz dpp dra drb drc drd dre drg drh dri drl drn dro drq drr drs drt dru drw dry dsb dse dsh dsi dsk dsl dsn dso dsq dsz dta dtb dtd dth dti dtk dtm dtn dto dtp dtr dts dtt dtu dty dua dub duc dud due duf dug duh dui duj duk dul dum dun duo dup duq dur dus duu duv duw dux duy duz dv dva dwa dwk dwl dwr dws dwu dww dwy dwz dya dyb dyd dyg dyi dym dyn dyo dyr dyu dyy dz dza dzd dze dzg dzl dzn eaa ebc ebg ebk ebo ebr ebu ecr ecs ecy ee eee efa efe efi ega egl egm ego egx egy ehs ehu eip eit eiv eja eka ekc eke ekg eki ekk ekl ekm eko ekp ekr eky el ele elh eli elk elm elo elp elu elx ema emb eme emg emi emk emm emn emo emp emq ems emu emw emx emy emz en ena enb enc end enf enh enl enm enn eno enq enr enu env enw enx eo eot epi era erg erh eri erk ero err ers ert erw es ese esg esh esi esk esl esm esn eso esq ess esu esx esy et etb etc eth etn eto etr ets ett etu etx etz eu eud euq eve evh evn ewo ext eya eyo eza eze fa faa fab fad faf fag fah fai faj fak fal fam fan fap far fat fau fax fay faz fbl fcs fer ff ffi ffm fgr fi fia fie fif fil fip fir fit fiu fiw fj fkk fkv fla flh fli fll fln flr fly fmp fmu fnb fng fni fo fod foi fom fon for fos fox fpe fqs fr frc frd frk frm fro frp frq frr frs frt fse fsl fss fub fuc fud fue fuf fuh fui fuj fum fun fuq fur fut fuu fuv fuy fvr fwa fwe fy ga gaa gab gac gad gae gaf gag gah gai gaj gak gal gam gan gao gap gaq gar gas gat gau gav gaw gax gay gaz gba gbb gbc gbd gbe gbf gbg gbh gbi gbj gbk gbl gbm gbn gbo gbp gbq gbr gbs gbu gbv gbw gbx gby gbz gcc gcd gce gcf gcl gcn gcr gct gd gda gdb gdc gdd gde gdf gdg gdh gdi gdj gdk gdl gdm gdn gdo gdq gdr gds gdt gdu gdx gea geb gec ged gef geg geh gei gej gek gel gem geq ges gev gew gex gey gez gfk gft gfx gga ggb ggd gge ggg ggk ggl ggn ggo ggr ggt ggu ggw gha ghc ghe ghh ghk ghl ghn gho ghr ghs ght gia gib gic gid gie gig gih gii gil gim gin gio gip giq gir gis git giu giw gix giy giz gji gjk gjm gjn gjr gju gka gkd gke gkn gko gkp gku gl glb glc gld glh gli glj glk gll glo glr glu glw gly gma gmb gmd gme gmg gmh gml gmm gmn gmq gmr gmu gmv gmw gmx gmy gmz gn gna gnb gnc gnd gne gng gnh gni gnj gnk gnl gnm gnn gno gnq gnr gnt gnu gnw gnz goa gob goc god goe gof gog goh goi goj gok gol gom gon goo gop goq gor gos got gou gov gow gox goy goz gpa gpe gpn gqa gqi gqn gqr gqu gra grb grc grd grg grh gri grj grk grm gro grq grr grs grt gru grv grw grx gry grz gse gsg gsl gsm gsn gso gsp gss gsw gta gti gtu gu gua gub guc gud gue guf gug guh gui guk gul gum gun guo gup guq gur gus gut guu guv guw gux guz gv gva gvc gve gvf gvj gvl gvm gvn gvo gvp gvr gvs gvy gwa gwb gwc gwd gwe gwf gwg gwi gwj gwm gwn gwr gwt gwu gww gwx gxx gya gyb gyd gye gyf gyg gyi gyl gym gyn gyo gyr gyy gyz gza gzi gzn ha haa hab hac had hae haf hag hah hai haj hak hal ham han hao hap haq har has hav haw hax hay haz hba hbb hbn hbo hbu hca hch hdn hds hdy he hea hed heg heh hei hem hgm hgw hhi hhr hhy hi hia hib hid hif hig hih hii hij hik hil him hio hir hit hiw hix hji hka hke hkh hkk hkn hks hla hlb hld hle hlt hlu hma hmb hmc hmd hme hmf hmg hmh hmi hmj hmk hml hmm hmn hmp hmq hmr hms hmt hmu hmv hmw hmx hmy hmz hna hnd hne hng hnh hni hnj hnm hnn hno hns hnu ho hoa hob hoc hod hoe hoh hoi hoj hok hol hom hoo hop hor hos hot hov how hoy hoz hpo hps hr hra hrc hre hrk hrm hro hrp hrr hrt hru hrw hrx hrz hsb hsh hsl hsn hss ht hti hto hts htu htx hu hub huc hud hue huf hug huh hui huj huk hul hum huo hup huq hur hus hut huu huv huw hux huy huz hvc hve hvk hvn hvv hwa hwc hwo hy hya hyw hyx hz ia iai ian iap iar iba ibb ibd ibe ibg ibh ibi ibl ibm ibn ibr ibu iby ica ich icl icr id ida idb idc idd ide idi idr ids idt idu ie ifa ifb ife iff ifk ifm ifu ify ig igb ige igg igl igm ign igo igs igw ihb ihi ihp ihw ii iin iir ijc ije ijj ijn ijo ijs ik ike ikh iki ikk ikl iko ikp ikr iks ikt ikv ikw ikx ikz ila ilb ilg ili ilk ill ilm ilo ilp ils ilu ilv ilw ima ime imi iml imn imo imr ims imt imy in inb inc ine ing inh inj inl inm inn ino inp ins int inz io ior iou iow ipi ipo iqu iqw ira ire irh iri irk irn iro irr iru irx iry is isa isc isd ise isg ish isi isk ism isn iso isr ist isu isv it itb itc itd ite iti itk itl itm ito itr its itt itv itw itx ity itz iu ium ivb ivv iw iwk iwm iwo iws ixc ixl iya iyo iyx izh izi izm izr izz ja jaa jab jac jad jae jaf jah jaj jak jal jam jan jao jaq jar jas jat jau jax jay jaz jbe jbi jbj jbk jbm jbn jbo jbr jbt jbu jbw jcs jct jda jdg jdt jeb jee jeg jeh jei jek jel jen jer jet jeu jgb jge jgk jgo jhi jhs ji jia jib jic jid jie jig jih jii jil jim jio jiq jit jiu jiv jiy jje jjr jka jkm jko jkp jkr jks jku jle jls jma jmb jmc jmd jmi jml jmn jmr jms jmw jmx jna jnd jng jni jnj jnl jns job jod jog jor jos jow jpa jpr jpx jqr jra jrb jrr jrt jru jsl jua jub juc jud juh jui juk jul jum jun juo jup jur jus jut juu juw juy jv jvd jvn jw jwi jya jye jyy ka kaa kab kac kad kae kaf kag kah kai kaj kak kam kao kap kaq kar kav kaw kax kay kba kbb kbc kbd kbe kbf kbg kbh kbi kbj kbk kbl kbm kbn kbo kbp kbq kbr kbs kbt kbu kbv kbw kbx kby kbz kca kcb kcc kcd kce kcf kcg kch kci kcj kck kcl kcm kcn kco kcp kcq kcr kcs kct kcu kcv kcw kcx kcy kcz kda kdc kdd kde kdf kdg kdh kdi kdj kdk kdl kdm kdn kdo kdp kdq kdr kdt kdu kdv kdw kdx kdy kdz kea keb kec ked kee kef keg keh kei kej kek kel kem ken keo kep keq ker kes ket keu kev kew kex key kez kfa kfb kfc kfd kfe kff kfg kfh kfi kfj kfk kfl kfm kfn kfo kfp kfq kfr kfs kft kfu kfv kfw kfx kfy kfz kg kga kgb kgc kgd kge kgf kgg kgh kgi kgj kgk kgl kgm kgn kgo kgp kgq kgr kgs kgt kgu kgv kgw kgx kgy kha khb khc khd khe khf khg khh khi khj khk khl khn kho khp khq khr khs kht khu khv khw khx khy khz ki kia kib kic kid kie kif kig kih kii kij kil kim kio kip kiq kis kit kiu kiv kiw kix kiy kiz kj kja kjb kjc kjd kje kjf kjg kjh kji kjj kjk kjl kjm kjn kjo kjp kjq kjr kjs kjt kju kjv kjx kjy kjz kk kka kkb kkc kkd kke kkf kkg kkh kki kkj kkk kkl kkm kkn kko kkp kkq kkr kks kkt kku kkv kkw kkx kky kkz kl kla klb klc kld kle klf klg klh kli klj klk kll klm kln klo klp klq klr kls klt klu klv klw klx kly klz km kma kmb kmc kmd kme kmf kmg kmh kmi kmj kmk kml kmm kmn kmo kmp kmq kmr kms kmt kmu kmv kmw kmx kmy kmz kn kna knb knc knd kne knf kng kni knj knk knl knm knn kno knp knq knr kns knt knu knv knw knx kny knz ko koa koc kod koe kof kog koh koi koj kok kol koo kop koq kos kot kou kov kow kox koy koz kpa kpb kpc kpd kpe kpf kpg kph kpi kpj kpk kpl kpm kpn kpo kpp kpq kpr kps kpt kpu kpv kpw kpx kpy kpz kqa kqb kqc kqd kqe kqf kqg kqh kqi kqj kqk kql kqm kqn kqo kqp kqq kqr kqs kqt kqu kqv kqw kqx kqy kqz kr kra krb krc krd kre krf krh kri krj krk krl krm krn kro krp krr krs krt kru krv krw krx kry krz ks ksa ksb ksc ksd kse ksf ksg ksh ksi ksj ksk ksl ksm ksn kso ksp ksq ksr kss kst ksu ksv ksw ksx ksy ksz kta ktb ktc ktd kte ktf ktg kth kti ktj ktk ktl ktm ktn kto ktp ktq ktr kts ktt ktu ktv ktw ktx kty ktz ku kub kuc kud kue kuf kug kuh kui kuj kuk kul kum kun kuo kup kuq kus kut kuu kuv kuw kux kuy kuz kv kva kvb kvc kvd kve kvf kvg kvh kvi kvj kvk kvl kvm kvn kvo kvp kvq kvr kvs kvt kvu kvv kvw kvx kvy kvz kw kwa kwb kwc kwd kwe kwf kwg kwh kwi kwj kwk kwl kwm kwn kwo kwp kwq kwr kws kwt kwu kwv kww kwx kwy kwz kxa kxb kxc kxd kxe kxf kxh kxi kxj kxk kxl kxm kxn kxo kxp kxq kxr kxs kxt kxu kxv kxw kxx kxy kxz ky kya kyb kyc kyd kye kyf kyg kyh kyi kyj kyk kyl kym kyn kyo kyp kyq kyr kys kyt kyu kyv kyw kyx kyy kyz kza kzb kzc kzd kze kzf kzg kzh kzi kzj kzk kzl kzm kzn kzo kzp kzq kzr kzs kzt kzu kzv kzw kzx kzy kzz la laa lab lac lad lae laf lag lah lai laj lak lal lam lan lap laq lar las lau law lax lay laz lb lba lbb lbc lbe lbf lbg lbi lbj lbk lbl lbm lbn lbo lbq lbr lbs lbt lbu lbv lbw lbx lby lbz lcc lcd lce lcf lch lcl lcm lcp lcq lcs lda ldb ldd ldg ldh ldi ldj ldk ldl ldm ldn ldo ldp ldq lea leb lec led lee lef leg leh lei lej lek lel lem len leo lep leq ler les let leu lev lew lex ley lez lfa lfn lg lga lgb lgg lgh lgi lgk lgl lgm lgn lgo lgq lgr lgs lgt lgu lgz lha lhh lhi lhl lhm lhn lhp lhs lht lhu li lia lib lic lid lie lif lig lih lii lij lik lil lio lip liq lir lis liu liv liw lix liy liz lja lje lji ljl ljp ljw ljx lka lkb lkc lkd lke lkh lki lkj lkl lkm lkn lko lkr lks lkt lku lky lla llb llc lld lle llf llg llh lli llj llk lll llm lln llo llp llq lls llu llx lma lmb lmc lmd lme lmf lmg lmh lmi lmj lmk lml lmm lmn lmo lmp lmq lmr lmu lmv lmw lmx lmy lmz ln lna lnb lnd lng lnh lni lnj lnl lnm lnn lno lns lnu lnw lnz lo loa lob loc loe lof log loh loi loj lok lol lom lon loo lop loq lor los lot lou lov low lox loy loz lpa lpe lpn lpo lpx lqr lra lrc lre lrg lri lrk lrl lrm lrn lro lrr lrt lrv lrz lsa lsb lsc lsd lse lsg lsh lsi lsl lsm lsn lso lsp lsr lss lst lsv lsw lsy lt ltc ltg lth lti ltn lto lts ltu lu lua luc lud lue luf luh lui luj luk lul lum lun luo lup luq lur lus lut luu luv luw luy luz lv lva lvi lvk lvl lvs lvu lwa lwe lwg lwh lwl lwm lwo lws lwt lwu lww lxm lya lyg lyn lzh lzl lzn lzz maa mab mad mae maf mag mai maj mak mam man map maq mas mat mau mav maw max maz mba mbb mbc mbd mbe mbf mbh mbi mbj mbk mbl mbm mbn mbo mbp mbq mbr mbs mbt mbu mbv mbw mbx mby mbz mca mcb mcc mcd mce mcf mcg mch mci mcj mck mcl mcm mcn mco mcp mcq mcr mcs mct mcu mcv mcw mcx mcy mcz mda mdb mdc mdd mde mdf mdg mdh mdi mdj mdk mdl mdm mdn mdp mdq mdr mds mdt mdu mdv mdw mdx mdy mdz mea meb mec med mee mef meg meh mei mej mek mel mem men meo mep meq mer mes met meu mev mew mey mez mfa mfb mfc mfd mfe mff mfg mfh mfi mfj mfk mfl mfm mfn mfo mfp mfq mfr mfs mft mfu mfv mfw mfx mfy mfz mg mga mgb mgc mgd mge mgf mgg mgh mgi mgj mgk mgl mgm mgn mgo mgp mgq mgr mgs mgt mgu mgv mgw mgx mgy mgz mh mha mhb mhc mhd mhe mhf mhg mhh mhi mhj mhk mhl mhm mhn mho mhp mhq mhr mhs mht mhu mhw mhx mhy mhz mi mia mib mic mid mie mif mig mih mii mij mik mil mim min mio mip miq mir mis mit miu miw mix miy miz mja mjb mjc mjd mje mjg mjh mji mjj mjk mjl mjm mjn mjo mjp mjq mjr mjs mjt mju mjv mjw mjx mjy mjz mk mka mkb mkc mke mkf mkg mkh mki mkj mkk mkl mkm mkn mko mkp mkq mkr mks mkt mku mkv mkw mkx mky mkz ml mla mlb mlc mld mle mlf mlh mli mlj mlk mll mlm mln mlo mlp mlq mlr mls mlu mlv mlw mlx mlz mma mmb mmc mmd mme mmf mmg mmh mmi mmj mmk mml mmm mmn mmo mmp mmq mmr mmt mmu mmv mmw mmx mmy mmz mn mna mnb mnc mnd mne mnf mng mnh mni mnj mnk mnl mnm mnn mno mnp mnq mnr mns mnt mnu mnv mnw mnx mny mnz mo moa moc mod moe mof mog moh moi moj mok mom moo mop moq mor mos mot mou mov mow mox moy moz mpa mpb mpc mpd mpe mpg mph mpi mpj mpk mpl mpm mpn mpo mpp mpq mpr mps mpt mpu mpv mpw mpx mpy mpz mqa mqb mqc mqe mqf mqg mqh mqi mqj mqk mql mqm mqn mqo mqp mqq mqr mqs mqt mqu mqv mqw mqx mqy mqz mr mra mrb mrc mrd mre mrf mrg mrh mrj mrk mrl mrm mrn mro mrp mrq mrr mrs mrt mru mrv mrw mrx mry mrz ms msb msc msd mse msf msg msh msi msj msk msl msm msn mso msp msq msr mss mst msu msv msw msx msy msz mt mta mtb mtc mtd mte mtf mtg mth mti mtj mtk mtl mtm mtn mto mtp mtq mtr mts mtt mtu mtv mtw mtx mty mua mub muc mud mue mug muh mui muj muk mul mum mun muo mup muq mur mus mut muu muv mux muy muz mva mvb mvd mve mvf mvg mvh mvi mvk mvl mvm mvn mvo mvp mvq mvr mvs mvt mvu mvv mvw mvx mvy mvz mwa mwb mwc mwd mwe mwf mwg mwh mwi mwj mwk mwl mwm mwn mwo mwp mwq mwr mws mwt mwu mwv mww mwx mwy mwz mxa mxb mxc mxd mxe mxf mxg mxh mxi mxj mxk mxl mxm mxn mxo mxp mxq mxr mxs mxt mxu mxv mxw mxx mxy mxz my myb myc myd mye myf myg myh myi myj myk myl mym myn myo myp myq myr mys myt myu myv myw myx myy myz mza mzb mzc mzd mze mzg mzh mzi mzj mzk mzl mzm mzn mzo mzp mzq mzr mzs mzt mzu mzv mzw mzx mzy mzz na naa nab nac nad nae naf nag nah nai naj nak nal nam nan nao nap naq nar nas nat naw nax nay naz nb nba nbb nbc nbd nbe nbf nbg nbh nbi nbj nbk nbm nbn nbo nbp nbq nbr nbs nbt nbu nbv nbw nbx nby nca ncb ncc ncd nce ncf ncg nch nci ncj nck ncl ncm ncn nco ncp ncq ncr ncs nct ncu ncx ncz nd nda ndb ndc ndd ndf ndg ndh ndi ndj ndk ndl ndm ndn ndp ndq ndr nds ndt ndu ndv ndw ndx ndy ndz ne nea neb nec ned nee nef neg neh nei nej nek nem nen neo neq ner nes net neu nev new nex ney nez nfa nfd nfl nfr nfu ng nga ngb ngc ngd nge ngf ngg ngh ngi ngj ngk ngl ngm ngn ngo ngp ngq ngr ngs ngt ngu ngv ngw ngx ngy ngz nha nhb nhc nhd nhe nhf nhg nhh nhi nhk nhm nhn nho nhp nhq nhr nht nhu nhv nhw nhx nhy nhz nia nib nic nid nie nif nig nih nii nij nik nil nim nin nio niq nir nis nit niu niv niw nix niy niz nja njb njd njh nji njj njl njm njn njo njr njs njt nju njx njy njz nka nkb nkc nkd nke nkf nkg nkh nki nkj nkk nkm nkn nko nkp nkq nkr nks nkt nku nkv nkw nkx nkz nl nla nlc nle nlg nli nlj nlk nll nlm nln nlo nlq nlr nlu nlv nlw nlx nly nlz nma nmb nmc nmd nme nmf nmg nmh nmi nmj nmk nml nmm nmn nmo nmp nmq nmr nms nmt nmu nmv nmw nmx nmy nmz nn nna nnb nnc nnd nne nnf nng nnh nni nnj nnk nnl nnm nnn nnp nnq nnr nns nnt nnu nnv nnw nnx nny nnz no noa noc nod noe nof nog noh noi noj nok nol nom non noo nop noq nos not nou nov now noy noz npa npb npg nph npi npl npn npo nps npu npx npy nqg nqk nql nqm nqn nqo nqq nqt nqy nr nra nrb nrc nre nrf nrg nri nrk nrl nrm nrn nrp nrr nrt nru nrx nrz nsa nsb nsc nsd nse nsf nsg nsh nsi nsk nsl nsm nsn nso nsp nsq nsr nss nst nsu nsv nsw nsx nsy nsz ntd nte ntg nti ntj ntk ntm nto ntp ntr nts ntu ntw ntx nty ntz nua nub nuc nud nue nuf nug nuh nui nuj nuk nul num nun nuo nup nuq nur nus nut nuu nuv nuw nux nuy nuz nv nvh nvm nvo nwa nwb nwc nwe nwg nwi nwm nwo nwr nww nwx nwy nxa nxd nxe nxg nxi nxk nxl nxm nxn nxo nxq nxr nxu nxx ny nyb nyc nyd nye nyf nyg nyh nyi nyj nyk nyl nym nyn nyo nyp nyq nyr nys nyt nyu nyv nyw nyx nyy nza nzb nzd nzi nzk nzm nzr nzs nzu nzy nzz oaa oac oak oar oav obi obk obl obm obo obr obt obu oc oca och ocm oco ocu oda odk odt odu ofo ofs ofu ogb ogc oge ogg ogo ogu oht ohu oia oie oin oj ojb ojc ojg ojp ojs ojv ojw oka okb okc okd oke okg okh oki okj okk okl okm okn oko okr oks oku okv okx okz ola old ole olk olm olo olr olt olu om oma omb omc ome omg omi omk oml omn omo omp omq omr omt omu omv omw omx omy ona onb one ong oni onj onk onn ono onp onr ons ont onu onw onx ood oog oon oor oos opa opk opm opo opt opy or ora orc ore org orh orn oro orr ors ort oru orv orw orx ory orz os osa osc osi osn oso osp ost osu osx ota otb otd ote oti otk otl otm otn oto otq otr ots ott otu otw otx oty otz oua oub oue oui oum oun ovd owi owl oyb oyd oym oyy ozm pa paa pab pac pad pae paf pag pah pai pak pal pam pao pap paq par pas pat pau pav paw pax pay paz pbb pbc pbe pbf pbg pbh pbi pbl pbm pbn pbo pbp pbr pbs pbt pbu pbv pby pbz pca pcb pcc pcd pce pcf pcg pch pci pcj pck pcl pcm pcn pcp pcr pcw pda pdc pdi pdn pdo pdt pdu pea peb ped pee pef peg peh pei pej pek pel pem peo pep peq pes pev pex pey pez pfa pfe pfl pga pgd pgg pgi pgk pgl pgn pgs pgu pgy pgz pha phd phg phh phi phj phk phl phm phn pho phq phr pht phu phv phw pi pia pib pic pid pie pif pig pih pii pij pil pim pin pio pip pir pis pit piu piv piw pix piy piz pjt pka pkb pkc pkg pkh pkn pko pkp pkr pks pkt pku pl pla plb plc pld ple plf plg plh plj plk pll pln plo plp plq plr pls plt plu plv plw ply plz pma pmb pmc pmd pme pmf pmh pmi pmj pmk pml pmm pmn pmo pmq pmr pms pmt pmu pmw pmx pmy pmz pna pnb pnc pnd pne png pnh pni pnj pnk pnl pnm pnn pno pnp pnq pnr pns pnt pnu pnv pnw pnx pny pnz poc pod poe pof pog poh poi pok pom pon poo pop poq pos pot pov pow pox poy poz ppa ppe ppi ppk ppl ppm ppn ppo ppp ppq ppr pps ppt ppu pqa pqe pqm pqw pra prb prc prd pre prf prg prh pri prk prl prm prn pro prp prq prr prs prt pru prw prx pry prz ps psa psc psd pse psg psh psi psl psm psn pso psp psq psr pss pst psu psw psy pt pta pth pti ptn pto ptp ptq ptr ptt ptu ptv ptw pty pua pub puc pud pue puf pug pui puj puk pum puo pup puq pur put puu puw pux puy puz pwa pwb pwg pwi pwm pwn pwo pwr pww pxm pye pym pyn pys pyu pyx pyy pze pzh pzn qaa..qtz qu qua qub quc qud quf qug quh qui quk qul qum qun qup quq qur qus quv quw qux quy quz qva qvc qve qvh qvi qvj qvl qvm qvn qvo qvp qvs qvw qvy qvz qwa qwc qwe qwh qwm qws qwt qxa qxc qxh qxl qxn qxo qxp qxq qxr qxs qxt qxu qxw qya qyp raa rab rac rad raf rag rah rai raj rak ral ram ran rao rap raq rar ras rat rau rav raw rax ray raz rbb rbk rbl rbp rcf rdb rea reb ree reg rei rej rel rem ren rer res ret rey rga rge rgk rgn rgr rgs rgu rhg rhp ria rib rie rif ril rim rin rir rit riu rjg rji rjs rka rkb rkh rki rkm rkt rkw rm rma rmb rmc rmd rme rmf rmg rmh rmi rmk rml rmm rmn rmo rmp rmq rmr rms rmt rmu rmv rmw rmx rmy rmz rn rna rnb rnd rng rnl rnn rnp rnr rnw ro roa rob roc rod roe rof rog rol rom roo rop ror rou row rpn rpt rri rrm rro rrt rsb rsi rsk rsl rsm rsn rsw rtc rth rtm rts rtw ru rub ruc rue ruf rug ruh rui ruk ruo rup ruq rut ruu ruy ruz rw rwa rwk rwl rwm rwo rwr rxd rxw ryn rys ryu rzh sa saa sab sac sad sae saf sah sai saj sak sal sam sao sap saq sar sas sat sau sav saw sax say saz sba sbb sbc sbd sbe sbf sbg sbh sbi sbj sbk sbl sbm sbn sbo sbp sbq sbr sbs sbt sbu sbv sbw sbx sby sbz sc sca scb sce scf scg sch sci sck scl scn sco scp scq scs sct scu scv scw scx sd sda sdb sdc sde sdf sdg sdh sdj sdk sdl sdm sdn sdo sdp sdq sdr sds sdt sdu sdv sdx sdz se sea seb sec sed see sef seg seh sei sej sek sel sem sen seo sep seq ser ses set seu sev sew sey sez sfb sfe sfm sfs sfw sg sga sgb sgc sgd sge sgg sgh sgi sgj sgk sgl sgm sgn sgo sgp sgr sgs sgt sgu sgw sgx sgy sgz sh sha shb shc shd she shg shh shi shj shk shl shm shn sho shp shq shr shs sht shu shv shw shx shy shz si sia sib sid sie sif sig sih sii sij sik sil sim sio sip siq sir sis sit siu siv siw six siy siz sja sjb sjc sjd sje sjg sjk sjl sjm sjn sjo sjp sjr sjs sjt sju sjw sk ska skb skc skd ske skf skg skh ski skj skk skm skn sko skp skq skr sks skt sku skv skw skx sky skz sl sla slc sld sle slf slg slh sli slj sll slm sln slp slq slr sls slt slu slw slx sly slz sm sma smb smc smd smf smg smh smi smj smk sml smm smn smp smq smr sms smt smu smv smw smx smy smz sn snb snc sne snf sng snh sni snj snk snl snm snn sno snp snq snr sns snu snv snw snx sny snz so soa sob soc sod soe sog soh soi soj sok sol son soo sop soq sor sos sou sov sow sox soy soz spb spc spd spe spg spi spk spl spm spn spo spp spq spr sps spt spu spv spx spy sq sqa sqh sqj sqk sqm sqn sqo sqq sqr sqs sqt squ sqx sr sra srb src sre srf srg srh sri srk srl srm srn sro srq srr srs srt sru srv srw srx sry srz ss ssa ssb ssc ssd sse ssf ssg ssh ssi ssj ssk ssl ssm ssn sso ssp ssq ssr sss sst ssu ssv ssx ssy ssz st sta stb std ste stf stg sth sti stj stk stl stm stn sto stp stq str sts stt stu stv stw sty su sua sub suc sue sug sui suj suk sul sum suo suq sur sus sut suv suw sux suy suz sv sva svb svc sve svk svm svr svs svx sw swb swc swf swg swh swi swj swk swl swm swn swo swp swq swr sws swt swu swv sww swx swy sxb sxc sxe sxg sxk sxl sxm sxn sxo sxr sxs sxu sxw sya syb syc syd syi syk syl sym syn syo syr sys syw syx syy sza szb szc szd sze szg szl szn szp szs szv szw szy ta taa tab tac tad tae taf tag tai taj tak tal tan tao tap taq tar tas tau tav taw tax tay taz tba tbb tbc tbd tbe tbf tbg tbh tbi tbj tbk tbl tbm tbn tbo tbp tbq tbr tbs tbt tbu tbv tbw tbx tby tbz tca tcb tcc tcd tce tcf tcg tch tci tck tcl tcm tcn tco tcp tcq tcs tct tcu tcw tcx tcy tcz tda tdb tdc tdd tde tdf tdg tdh tdi tdj tdk tdl tdm tdn tdo tdq tdr tds tdt tdu tdv tdx tdy te tea teb tec ted tee tef teg teh tei tek tem ten teo tep teq ter tes tet teu tev tew tex tey tez tfi tfn tfo tfr tft tg tga tgb tgc tgd tge tgf tgg tgh tgi tgj tgn tgo tgp tgq tgr tgs tgt tgu tgv tgw tgx tgy tgz th thc thd the thf thh thi thk thl thm thn thp thq thr ths tht thu thv thw thx thy thz ti tia tic tid tie tif tig tih tii tij tik til tim tin tio tip tiq tis tit tiu tiv tiw tix tiy tiz tja tjg tji tjj tjl tjm tjn tjo tjp tjs tju tjw tk tka tkb tkd tke tkf tkg tkk tkl tkm tkn tkp tkq tkr tks tkt tku tkv tkw tkx tkz tl tla tlb tlc tld tlf tlg tlh tli tlj tlk tll tlm tln tlo tlp tlq tlr tls tlt tlu tlv tlw tlx tly tma tmb tmc tmd tme tmf tmg tmh tmi tmj tmk tml tmm tmn tmo tmp tmq tmr tms tmt tmu tmv tmw tmy tmz tn tna tnb tnc tnd tne tnf tng tnh tni tnk tnl tnm tnn tno tnp tnq tnr tns tnt tnu tnv tnw tnx tny tnz to tob toc tod toe tof tog toh toi toj tok tol tom too top toq tor tos tou tov tow tox toy toz tpa tpc tpe tpf tpg tpi tpj tpk tpl tpm tpn tpo tpp tpq tpr tpt tpu tpv tpw tpx tpy tpz tqb tql tqm tqn tqo tqp tqq tqr tqt tqu tqw tr tra trb trc trd tre trf trg trh tri trj trk trl trm trn tro trp trq trr trs trt tru trv trw trx try trz ts tsa tsb tsc tsd tse tsf tsg tsh tsi tsj tsk tsl tsm tsp tsq tsr tss tst tsu tsv tsw tsx tsy tsz tt tta ttb ttc ttd tte ttf ttg tth tti ttj ttk ttl ttm ttn tto ttp ttq ttr tts ttt ttu ttv ttw tty ttz tua tub tuc tud tue tuf tug tuh tui tuj tul tum tun tuo tup tuq tus tut tuu tuv tuw tux tuy tuz tva tvd tve tvi tvk tvl tvm tvn tvo tvs tvt tvu tvw tvx tvy tw twa twb twc twd twe twf twg twh twl twm twn two twp twq twr twt twu tww twx twy txa txb txc txe txg txh txi txj txm txn txo txq txr txs txt txu txx txy ty tya tye tyh tyi tyj tyl tyn typ tyr tys tyt tyu tyv tyx tyy tyz tza tzh tzj tzl tzm tzn tzo tzx uam uan uar uba ubi ubl ubr ubu uby uda ude udg udi udj udl udm udu ues ufi ug uga ugb uge ugh ugn ugo ugy uha uhn uis uiv uji uk uka ukg ukh uki ukk ukl ukp ukq uks uku ukv ukw uky ula ulb ulc ule ulf uli ulk ull ulm uln ulu ulw uly uma umb umc umd umg umi umm umn umo ump umr ums umu una und une ung uni unk unm unn unp unr unu unx unz uok uon upi upv ur ura urb urc ure urf urg urh uri urj urk url urm urn uro urp urr urt uru urv urw urx ury urz usa ush usi usk usp uss usu uta ute uth utp utr utu uum uun uur uuu uve uvh uvl uwa uya uz uzn uzs vaa vae vaf vag vah vai vaj val vam van vao vap var vas vau vav vay vbb vbk ve vec ved vel vem veo vep ver vgr vgt vi vic vid vif vig vil vin vis vit viv vjk vka vki vkj vkk vkl vkm vkn vko vkp vkt vku vkz vlp vls vma vmb vmc vmd vme vmf vmg vmh vmi vmj vmk vml vmm vmp vmq vmr vms vmu vmv vmw vmx vmy vmz vnk vnm vnp vo vor vot vra vro vrs vrt vsi vsl vsn vsv vto vum vun vut vwa wa waa wab wac wad wae waf wag wah wai waj wak wal wam wan wao wap waq war was wat wau wav waw wax way waz wba wbb wbe wbf wbh wbi wbj wbk wbl wbm wbp wbq wbr wbs wbt wbv wbw wca wci wdd wdg wdj wdk wdt wdu wdy wea wec wed weg weh wei wem wen weo wep wer wes wet weu wew wfg wga wgb wgg wgi wgo wgu wgw wgy wha whg whk whu wib wic wie wif wig wih wii wij wik wil wim win wir wit wiu wiv wiw wiy wja wji wka wkb wkd wkl wkr wku wkw wky wla wlc wle wlg wlh wli wlk wll wlm wlo wlr wls wlu wlv wlw wlx wly wma wmb wmc wmd wme wmg wmh wmi wmm wmn wmo wms wmt wmw wmx wnb wnc wnd wne wng wni wnk wnm wnn wno wnp wnu wnw wny wo woa wob woc wod woe wof wog woi wok wom won woo wor wos wow woy wpc wra wrb wrd wrg wrh wri wrk wrl wrm wrn wro wrp wrr wrs wru wrv wrw wrx wry wrz wsa wsg wsi wsk wsr wss wsu wsv wtb wtf wth wti wtk wtm wtw wua wub wud wuh wul wum wun wur wut wuu wuv wux wuy wwa wwb wwo wwr www wxa wxw wya wyb wyi wym wyn wyr wyy xaa xab xac xad xae xag xai xaj xak xal xam xan xao xap xaq xar xas xat xau xav xaw xay xba xbb xbc xbd xbe xbg xbi xbj xbm xbn xbo xbp xbr xbw xbx xby xcb xcc xce xcg xch xcl xcm xcn xco xcr xct xcu xcv xcw xcy xda xdc xdk xdm xdo xdq xdy xeb xed xeg xel xem xep xer xes xet xeu xfa xga xgb xgd xgf xgg xgi xgl xgm xgn xgr xgu xgw xh xha xhc xhd xhe xhm xhr xht xhu xhv xia xib xii xil xin xip xir xis xiv xiy xjb xjt xka xkb xkc xkd xke xkf xkg xkh xki xkj xkk xkl xkn xko xkp xkq xkr xks xkt xku xkv xkw xkx xky xkz xla xlb xlc xld xle xlg xli xln xlo xlp xls xlu xly xma xmb xmc xmd xme xmf xmg xmh xmj xmk xml xmm xmn xmo xmp xmq xmr xms xmt xmu xmv xmw xmx xmy xmz xna xnb xnd xng xnh xni xnj xnk xnm xnn xno xnq xnr xns xnt xnu xny xnz xoc xod xog xoi xok xom xon xoo xop xor xow xpa xpb xpc xpd xpe xpf xpg xph xpi xpj xpk xpl xpm xpn xpo xpp xpq xpr xps xpt xpu xpv xpw xpx xpy xpz xqa xqt xra xrb xrd xre xrg xri xrm xrn xrq xrr xrt xru xrw xsa xsb xsc xsd xse xsh xsi xsj xsl xsm xsn xso xsp xsq xsr xss xsu xsv xsy xta xtb xtc xtd xte xtg xth xti xtj xtl xtm xtn xto xtp xtq xtr xts xtt xtu xtv xtw xty xtz xua xub xud xug xuj xul xum xun xuo xup xur xut xuu xve xvi xvn xvo xvs xwa xwc xwd xwe xwg xwj xwk xwl xwo xwr xwt xww xxb xxk xxm xxr xxt xya xyb xyj xyk xyl xyt xyy xzh xzm xzp yaa yab yac yad yae yaf yag yah yai yaj yak yal yam yan yao yap yaq yar yas yat yau yav yaw yax yay yaz yba ybb ybd ybe ybh ybi ybj ybk ybl ybm ybn ybo ybx yby ych ycl ycn ycp ycr yda ydd yde ydg ydk yds yea yec yee yei yej yel yen yer yes yet yeu yev yey yga ygi ygl ygm ygp ygr ygs ygu ygw yha yhd yhl yhs yi yia yif yig yih yii yij yik yil yim yin yip yiq yir yis yit yiu yiv yix yiy yiz yka ykg ykh yki ykk ykl ykm ykn yko ykr ykt yku yky yla ylb yle ylg yli yll ylm yln ylo ylr ylu yly yma ymb ymc ymd yme ymg ymh ymi ymk yml ymm ymn ymo ymp ymq ymr yms ymt ymx ymz yna ynb ynd yne yng ynh ynk ynl ynn yno ynq yns ynu yo yob yog yoi yok yol yom yon yos yot yox yoy ypa ypb ypg yph ypk ypm ypn ypo ypp ypz yra yrb yre yri yrk yrl yrm yrn yro yrs yrw yry ysc ysd ysg ysl ysm ysn yso ysp ysr yss ysy yta ytl ytp ytw yty yua yub yuc yud yue yuf yug yui yuj yuk yul yum yun yup yuq yur yut yuu yuw yux yuy yuz yva yvt ywa ywg ywl ywn ywq ywr ywt ywu yww yxa yxg yxl yxm yxu yxy yyr yyu yyz yzg yzk za zaa zab zac zad zae zaf zag zah zai zaj zak zal zam zao zap zaq zar zas zat zau zav zaw zax zay zaz zba zbc zbe zbl zbt zbu zbw zca zcd zch zdj zea zeg zeh zem zen zga zgb zgh zgm zgn zgr zh zhb zhd zhi zhn zhw zhx zia zib zik zil zim zin zir ziw ziz zka zkb zkd zkg zkh zkk zkn zko zkp zkr zkt zku zkv zkz zla zle zlj zlm zln zlq zls zlu zlw zma zmb zmc zmd zme zmf zmg zmh zmi zmj zmk zml zmm zmn zmo zmp zmq zmr zms zmt zmu zmv zmw zmx zmy zmz zna znd zne zng znk zns zoc zoh zom zoo zoq zor zos zpa zpb zpc zpd zpe zpf zpg zph zpi zpj zpk zpl zpm zpn zpo zpp zpq zpr zps zpt zpu zpv zpw zpx zpy zpz zqe zra zrg zrn zro zrp zrs zsa zsk zsl zsm zsr zsu zte ztg ztl ztm ztn ztp ztq zts ztt ztu ztx zty zu zua zuh zum zun zuy zwa zxx zyb zyg zyj zyn zyp zza zzj';
  // </generated:language-subtags>

  // BCP 47 well-formedness plus a registry check on the primary subtag. Shape
  // alone accepts "eng" and "em-US", which look like language tags but are not
  // registered: the IANA registry lists a three-letter subtag only when no
  // two-letter one exists, so "en" is registered and "eng" is not.
  // The registry also lists the range qaa..qtz, reserved for private use, as
  // one entry of Type: language, which the generated list doesn't spell out:
  // ACT de46e4 counts it as a known language subtag too.
  // A page uses few distinct subtags: each is looked up in the list text and
  // remembered, and the Set is built only once many have been asked for.
  let __languageSubtagSet = null;
  let __languageSubtagText = null;
  const __languageSubtagSeen = new Map();
  function isRegisteredLanguageSubtag(subtag) {
    const c = String(subtag || '').toLowerCase();
    if (/^q[a-t][a-z]$/.test(c)) return true;
    if (__languageSubtagSet) return __languageSubtagSet.has(c);
    const seen = __languageSubtagSeen.get(c);
    if (seen !== undefined) return seen;
    if (__languageSubtagSeen.size >= 8) {
      __languageSubtagSet = new Set(LANGUAGE_SUBTAGS.split(' '));
      return __languageSubtagSet.has(c);
    }
    if (!__languageSubtagText) __languageSubtagText = ' ' + LANGUAGE_SUBTAGS + ' ';
    const found = c !== '' && !c.includes(' ') && __languageSubtagText.includes(' ' + c + ' ');
    __languageSubtagSeen.set(c, found);
    return found;
  }

  // <generated:iso-639-alpha3>
  const ISO_639_ALPHA3_WITH_ALPHA2 =
    'aar abk afr aka alb amh ara arg arm asm ava ave aym aze bak bam baq bel ben bih bis bod bos bre bul bur cat ces cha che chi chu chv cor cos cre cym cze dan deu div dut dzo ell eng epo est eus ewe fao fas fij fin fra fre fry ful geo ger gla gle glg glv gre grn guj hat hau hbs heb her hin hmo hrv hun hye ibo ice ido iii iku ile ina ind ipk isl ita jav jpn kal kan kas kat kau kaz khm kik kin kir kom kon kor kua kur lao lat lav lim lin lit ltz lub lug mac mah mal mao mar may mkd mlg mlt mon mri msa mya nau nav nbl nde ndo nep nld nno nob nor nya oci oji ori orm oss pan per pli pol por pus que roh ron rum run rus sag san sin slk slo slv sme smo sna snd som sot spa sqi srd srp ssw sun swa swe tah tam tat tel tgk tgl tha tib tir ton tsn tso tuk tur twi uig ukr urd uzb ven vie vol wel wln wol xho yid yor zha zho zul';
  // </generated:iso-639-alpha3>

  // Any ISO 639 language code: what the registry lists, plus the three-letter
  // ISO 639-2 and 639-3 codes of languages that have a two-letter one (eng,
  // fra, fre, ger, hbs…), which it leaves out, and the qaa to qtz range ISO
  // 639-2 reserves for local use. Some standards accept these where BCP 47
  // does not (RGAA's "Code de langue": ISO 639-1, ISO 639-2 and later).
  let __iso639Alpha3Set = null;
  function isIso639LanguageCode(code) {
    const c = String(code || '').toLowerCase();
    if (!/^[a-z]{2,3}$/.test(c)) return false;
    if (/^q[a-t][a-z]$/.test(c)) return true;
    if (!__iso639Alpha3Set) __iso639Alpha3Set = new Set(ISO_639_ALPHA3_WITH_ALPHA2.split(' '));
    return __iso639Alpha3Set.has(c) || isRegisteredLanguageSubtag(c);
  }

  // options.codes: 'registry' (the default) checks the primary subtag against
  // the IANA registry, as BCP 47 does; 'iso639' accepts any ISO 639 code
  // (isIso639LanguageCode).
  function isValidLanguageTag(value, options) {
    const raw = String(value == null ? '' : value).trim();
    if (!raw) return false;
    if (!/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{1,8})*$/.test(raw)) return false;
    const primary = raw.split('-')[0];
    return options && options.codes === 'iso639'
      ? isIso639LanguageCode(primary)
      : isRegisteredLanguageSubtag(primary);
  }

  const document = opts && opts.document ? opts.document : null;
  const window = opts && opts.window ? opts.window : null;
  // engineOptions.styleSheetTexts: the text of style sheets the page can't read.
  const suppliedStyleSheets = Array.isArray(opts && opts.styleSheetTexts)
    ? opts.styleSheetTexts
    : [];
  // Some engine paths may not pass opts.window; recover it from document when possible.
  const realmWindow = window || (document && dom.defaultView(document)) || null;
  // opts.root accepts either a single element (back-compat -- every
  // existing call site, including every test, passes one) or an array of
  // elements (multi-region contextSelector support, dom-runner.js). Every
  // internal consumer below works off `roots` (always an array, possibly
  // empty) rather than assuming a single element.
  const roots = (() => {
    const r = opts && opts.root;
    if (Array.isArray(r)) return r.filter((x) => x && typeof x === 'object');
    if (r && typeof r === 'object') return [r];
    return [];
  })();
  // Default on: opt OUT with `includeShadowDom: false`, not opt in.
  const includeShadowDom = !(opts && opts.includeShadowDom === false);
  // Default off: by default, helper queries skip structurally/CSS-hidden
  // subtrees (display:none, [hidden], closed <details>, etc.). Callers can
  // opt out with includeHiddenElements:true.
  const includeHiddenElements = !!(opts && opts.includeHiddenElements === true);
  const excludeSelectors = Array.isArray(opts && opts.excludeSelectors)
    ? opts.excludeSelectors
    : [];
  // Default off: explicit opt-in for "this scan target was never meant to
  // represent a real page" (e.g. a raw component fragment parsed on its
  // own), regardless of whether document.documentElement happens to be in
  // scope. See isWholeDocumentScope() below.
  const fragment = !!(opts && opts.fragment === true);
  // engineOptions.embeddedAriaHidden: the document is shown in a frame under
  // aria-hidden="true", so every element is read as under an aria-hidden
  // ancestor, out of the accessibility tree but for what overrides that.
  const embeddedAriaHidden = !!(opts && opts.embeddedAriaHidden === true);
  // engineOptions.embeddedInert: the document is shown in a frame under
  // [inert], so every element is read as inert content is.
  const embeddedInert = !!(opts && opts.embeddedInert === true);
  // engineOptions.topLevelDocument: whether the document is a page of its
  // own, whatever window it is in (see isTopLevelDocument()); null detects it.
  const topLevelDocumentOption =
    opts && typeof opts.topLevelDocument === 'boolean' ? opts.topLevelDocument : null;
  // engineOptions.assumeModal: where the DOM cannot open a modal dialog (no
  // showModal(), as in jsdom), take an open <dialog aria-modal="true"> as
  // one, for a test that stands in for showModal() with those attributes.
  // Without it, only a dialog matching :modal makes the page behind inert.
  const assumeModal = !!(opts && opts.assumeModal === true);

  // Rule-scoped excludes (engineOptions.rules[ruleId].excludeSelectors), set
  // by dom-runner.js immediately before invoking each rule's applicability/
  // run function via __setActiveRuleExcludeSelectors(). Safe as mutable
  // closure state because rule execution is synchronous and single-rule-
  // at-a-time: exactly one rule's excludes are ever "active" at once.
  var __activeRuleExcludeSelectors = [];
  // The effective list and its cache key, computed once per change of the
  // active rule's excludes rather than on every isExcluded() call: sorting
  // and joining the list per element made each exclude selector add about
  // 40% to a scan.
  var __effectiveExcludeSelectors = null;
  var __selectorOptsKey = null;

  function __getEffectiveExcludeSelectors() {
    if (__effectiveExcludeSelectors === null) {
      __effectiveExcludeSelectors = __activeRuleExcludeSelectors.length
        ? excludeSelectors.concat(__activeRuleExcludeSelectors)
        : excludeSelectors;
    }
    return __effectiveExcludeSelectors;
  }

  function __setActiveRuleExcludeSelectors(list) {
    __activeRuleExcludeSelectors = normalizeSelectorList(list);
    __effectiveExcludeSelectors = null;
    __selectorOptsKey = null;
  }

  // Selector-related caches (selector uniqueness index, per-element built
  // selector strings) depend on includeShadowDom/the effective exclude
  // list, since those change which elements are considered when checking
  // uniqueness. The underlying storage is shared across createDomHelpers()
  // calls on the same window/document (see __domSharedCache below), so a
  // run -- or a rule with its own rule-scoped excludes -- must not
  // read/write another run/rule's cached selectors. This key partitions
  // those caches per effective option set; recomputed whenever the active
  // rule's excludes change (__setActiveRuleExcludeSelectors), not a constant.
  function __getSelectorOptsKey() {
    if (__selectorOptsKey === null) {
      __selectorOptsKey =
        (includeShadowDom ? 'sd1' : 'sd0') +
        '|' +
        __getEffectiveExcludeSelectors().slice().sort().join(',');
    }
    return __selectorOptsKey;
  }

  // -------------------------------------------------------------------------
  // Per-run shared caches (DOM helpers)
  // Stored on the realm window when possible so multiple helper instances
  // within the same run share caches deterministically.
  // -------------------------------------------------------------------------
  var __domSharedCache = Object.create(null);
  var __selectorCache = null;
  var __outerHtmlCache = null;
  var __siblingIndexCache = null; // WeakMap<Element, {first, last, info, tagCounts}>
  var __idLookupDocCache = null; // Map<string, Element|null>
  var __idLookupRootCache = null; // Map<string, Element|null>
  var __idRefCacheByRoot = null; // WeakMap<object, Map<string, {refs, missing, flags, partsLen}>>
  var __idRefCacheByTree = null; // WeakMap<ShadowRoot|Document, Map<...>>, the same for a tree other than the document
  var __idRefReverseIndexByScope = null; // WeakMap<object, Map<string, Set<Element>>>
  var __uniqIndexByScope = null; // WeakMap<object, object> (selector uniqueness index per scope)
  var __shadowRootsByRoot = null; // WeakMap<object, Array<object>> (cached open shadow roots per root)
  var __shadowRootsByOpts = null; // Map<optsKey, WeakMap<object, Array<object>>> (the same, with excludes)
  var __excludedCache = null; // Map<optsKey, WeakMap<Element, boolean>> (isExcluded results)

  // Shared recursion-depth guard across the mutually-recursive naming
  // functions (computeIdRefTargetTextAlternative <-> getContentNameInfo <->
  // getAccessibleNameInfo, via aria-labelledby targets that themselves
  // contain elements with their own aria-labelledby). Each per-call
  // `visited` Set only guards against cycles *within* a single top-level
  // getTextFromIdRefs() invocation; a cross-function hop (e.g. resolving a
  // labelledby target's content, which contains a descendant with its own
  // aria-labelledby) starts a *fresh* visited Set and would defeat that
  // guard on a genuine circular reference. This counter bounds the total
  // combined call depth regardless of which function is on the stack.
  var __nameComputationDepth = 0;
  var __NAME_COMPUTATION_MAX_DEPTH = 40;
  // The elements whose text is being worked out right now, across nested
  // computations (a label's content naming an element referenced back to
  // the label): one met again is a cycle and gives no text, as accname
  // visits a node once. The depth bound alone let a cycle branch at every
  // level, thousands of walks for a few elements.
  const __namingInProgress = new Set();

  // -------------------------------------------------------------------------
  // Optional per-run performance counters (debug/benchmark only)
  // -------------------------------------------------------------------------
  const __perfEnabled = !!(opts && opts.perfStats);
  const __perf = __perfEnabled ? { enabled: true, counters: Object.create(null) } : null;

  function __perfInc(key, n) {
    if (!__perfEnabled || !__perf) return;
    const k = String(key);
    const add = n == null ? 1 : Number(n) || 0;
    __perf.counters[k] = (__perf.counters[k] || 0) + add;
  }

  function getPerfStats() {
    if (!__perfEnabled || !__perf) return { enabled: false, counters: {} };
    // Return a shallow copy to prevent accidental mutation by callers
    return { enabled: true, counters: { ...__perf.counters } };
  }

  function resetPerfStats() {
    if (!__perfEnabled || !__perf) return;
    __perf.counters = Object.create(null);
  }

  // -------------------------------------------------------------------------
  // Shared escaping helpers (reduce per-call allocations, deterministic)
  // -------------------------------------------------------------------------
  const __w = realmWindow || window;
  // Spec-accurate CSS.escape() fallback (CSSOM "serialize an identifier"
  // algorithm) for environments without a native window.CSS.escape, such
  // as jsdom. Must handle CSS identifiers that start with a digit or a
  // hyphen+digit (e.g. UUID-style element IDs): an unescaped leading digit
  // makes the selector fragment invalid CSS, so buildSelectorUncached's
  // el.matches(candidate) verification throws (silently caught) and the
  // selector degrades to a bare tag name, losing all positional/uniqueness
  // information.
  function __cssEscapeIdentFallback(value) {
    const string = String(value);
    const length = string.length;
    const firstCodeUnit = string.charCodeAt(0);
    if (length === 1 && firstCodeUnit === 0x002d) return '\\' + string;
    let result = '';
    for (let index = 0; index < length; index++) {
      const codeUnit = string.charCodeAt(index);
      if (codeUnit === 0x0000) {
        result += '\uFFFD';
        continue;
      }
      if (
        (codeUnit >= 0x0001 && codeUnit <= 0x001f) ||
        codeUnit === 0x007f ||
        (index === 0 && codeUnit >= 0x0030 && codeUnit <= 0x0039) ||
        (index === 1 && codeUnit >= 0x0030 && codeUnit <= 0x0039 && firstCodeUnit === 0x002d)
      ) {
        result += '\\' + codeUnit.toString(16) + ' ';
        continue;
      }
      if (
        codeUnit >= 0x0080 ||
        codeUnit === 0x002d ||
        codeUnit === 0x005f ||
        (codeUnit >= 0x0030 && codeUnit <= 0x0039) ||
        (codeUnit >= 0x0041 && codeUnit <= 0x005a) ||
        (codeUnit >= 0x0061 && codeUnit <= 0x007a)
      ) {
        result += string.charAt(index);
        continue;
      }
      result += '\\' + string.charAt(index);
    }
    return result;
  }
  const __cssEscapeIdent = (s) => {
    try {
      if (__w && __w.CSS && typeof __w.CSS.escape === 'function') return __w.CSS.escape(String(s));
    } catch {}
    return __cssEscapeIdentFallback(s);
  };
  // A value for a quoted CSS attribute selector (`[attr="..."]`): a
  // backslash and a double quote escaped with a backslash, and a control
  // character as a hex escape ("\a " for a newline), which CSS reads back
  // as that character, where a raw newline ends the string and the selector
  // doesn't parse.
  const __escapeAttrValue = (s) =>
    // eslint-disable-next-line no-control-regex -- control characters are what it escapes
    String(s).replace(/[\\"\u0001-\u001f\u007f]/g, (c) =>
      c === '\\' || c === '"' ? '\\' + c : '\\' + c.charCodeAt(0).toString(16) + ' '
    );
  // Whether a selector can name an attribute value, or an id, exactly: CSS
  // reads a NUL or a lone surrogate, escaped or not, as U+FFFD, so a
  // selector holding one never matches the element it was built from. A
  // value longer than SELECTOR_VALUE_MAX is not used either, so a 2 MB
  // aria-label doesn't make a 2 MB selector: the element's path names it.
  const SELECTOR_VALUE_MAX = 256;
  const __valueSelectable = (s) => {
    const v = String(s);
    return (
      v.length <= SELECTOR_VALUE_MAX &&
      // eslint-disable-next-line no-control-regex -- a NUL is what it looks for
      !/\u0000|[\ud800-\udbff](?![\udc00-\udfff])|(?:^|[^\ud800-\udbff])[\udc00-\udfff]/.test(v)
    );
  };

  // --- eligibility utilities ---
  const isElement = (n) => !!n && dom.nodeType(n) === 1;
  // el.closest(selector), worked out once per element and selector for the
  // run: an element's answer is itself, where it matches, else its parent
  // element's, so asking it of every element of a deep page costs the
  // elements, not elements x depth. Throws where closest() would (a
  // selector that doesn't parse).
  function closestCached(el, selector) {
    let bySelector;
    try {
      const all =
        __domSharedCache.closestBySelector || (__domSharedCache.closestBySelector = new Map());
      bySelector = all.get(selector);
      if (!bySelector) all.set(selector, (bySelector = new WeakMap()));
    } catch {
      return dom.call(el, 'closest', selector);
    }
    if (bySelector.has(el)) return bySelector.get(el);
    const path = [];
    let above = null;
    for (let cur = el; cur; cur = dom.parentElement(cur)) {
      if (bySelector.has(cur)) {
        above = bySelector.get(cur);
        break;
      }
      path.push(cur);
    }
    for (let i = path.length - 1; i >= 0; i--) {
      if (dom.matches(path[i], selector)) above = path[i];
      bySelector.set(path[i], above);
    }
    return bySelector.get(el);
  }
  // The <math> element el is in, or is, where the page has no layout
  // (jsdom), which can't style a formula; null otherwise. Decided once per
  // document.
  const __layoutByDoc = new WeakMap();
  const brokenMathRoot = (el) => {
    let math;
    try {
      math = el && typeof el === 'object' ? closestCached(el, 'math') : null;
    } catch {
      return null;
    }
    if (!math) return null;
    let doc;
    try {
      doc = dom.ownerDocument(math);
    } catch {
      return null;
    }
    if (!doc) return null;
    if (!__layoutByDoc.has(doc)) __layoutByDoc.set(doc, hasLayoutOf(math));
    return __layoutByDoc.get(doc) ? null : math;
  };

  // jsdom resolves an inherited value an element doesn't declare by
  // recursing into its parent's, and keeps it once resolved: read first on
  // an element a thousand or so levels deep, it runs out of stack, and
  // where it does depends on how much stack the caller has used, so the
  // same page gave a different verdict from one entry point, or one run,
  // to the next. Each property read on an element deeper than this has
  // it resolved on the elements above first, from the top down, once per
  // element and property for the run, so no read recurses far and every
  // read gives the value it would without the limit.
  const __WARM_UP_DEPTH = 100;
  const __warmedByProp = new Map();
  const __styleKeyIsProperty = new Map();
  // An engine with the current CSS object model (a browser, jsdom 31):
  // it applies @layer, @supports and @media, and has a browser's own style
  // sheet. jsdom 29 has neither.
  const __currentCssomByDoc = new WeakMap();
  function __currentCssom(node) {
    let doc = null;
    try {
      doc = dom.nodeType(node) === 9 ? node : dom.ownerDocument(node);
    } catch {}
    if (!doc) return false;
    let has = __currentCssomByDoc.get(doc);
    if (has === undefined) {
      const view = window || dom.defaultView(doc);
      has = !!view && typeof view.CSSStartingStyleRule === 'function';
      __currentCssomByDoc.set(doc, has);
    }
    return has;
  }
  // Inherited properties others are computed from (system colors from
  // color-scheme, em from font-size, logical sides from the writing mode),
  // warmed first: jsdom 31 resolves them on each element read.
  const __WARM_UP_BASE = ['writing-mode', 'direction', 'color-scheme', 'font-size', 'color'];
  function warmInheritedUp(el, prop) {
    if (!__WARM_UP_BASE.includes(prop) && __currentCssom(el))
      for (const base of __WARM_UP_BASE) warmInheritedUp(el, base);
    let warmed = __warmedByProp.get(prop);
    if (!warmed) __warmedByProp.set(prop, (warmed = new WeakSet()));
    if (warmed.has(el)) return;
    const above = [];
    for (let p = dom.parentElement(el); p && !warmed.has(p); p = dom.parentElement(p))
      above.push(p);
    const view = realmWindow || window;
    for (let i = above.length - 1; i >= 0; i--) {
      try {
        view.getComputedStyle(above[i]).getPropertyValue(prop);
      } catch {}
      warmed.add(above[i]);
    }
    warmed.add(el);
  }
  function withInheritedWarmUp(cs, el) {
    const isProperty = (target, key) => {
      if (__styleKeyIsProperty.has(key)) return __styleKeyIsProperty.get(key);
      let desc = null;
      for (let o = target; o && !desc; o = Object.getPrototypeOf(o))
        desc = Object.getOwnPropertyDescriptor(o, key);
      const yes =
        !!desc &&
        typeof desc.get === 'function' &&
        !['length', 'cssText', 'parentRule', 'cssFloat'].includes(key);
      __styleKeyIsProperty.set(key, yes);
      return yes;
    };
    const kebab = (key) => key.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
    return new Proxy(cs, {
      get(target, key) {
        if (key === 'getPropertyValue') {
          return (name) => {
            warmInheritedUp(el, String(name).toLowerCase());
            return target.getPropertyValue(name);
          };
        }
        if (typeof key === 'string' && isProperty(target, key)) {
          warmInheritedUp(el, key.startsWith('webkit') ? '-' + kebab(key) : kebab(key));
        }
        const v = Reflect.get(target, key, target);
        return typeof v === 'function' ? v.bind(target) : v;
      }
    });
  }

  // -------- What jsdom's getComputedStyle leaves out --------
  //
  // Under jsdom (no layout), some values a browser computes are missing
  // from getComputedStyle, and are put in here, as computedStyle reads them
  // (withLayeredOverrides):
  // - The `overflow` shorthand is not expanded: `overflow: auto` leaves
  //   overflow-x and overflow-y "visible", and `overflow-y: scroll` leaves
  //   overflow "". The longhands take the shorthand's one or two values,
  //   and, as CSS Overflow 3 computes them, `visible` becomes `auto` (and
  //   `clip` `hidden`) when the other axis scrolls or hides.
  // - A <marquee hidden> is drawn in Chromium (display: inline-block), but
  //   jsdom's [hidden] rule gives it display: none. Where no author rule
  //   or style attribute sets its display, it is inline-block, as Chromium
  //   draws it. Whether other engines draw it is unverified.
  // - HTML's presentational hints (HTML, Rendering, 15.3) and SVG's fill
  //   presentation attribute set no style: `<font color>`, `<body text>`,
  //   `<body link>` (on links; `vlink` and `alink` are left out, as jsdom
  //   visits and activates no link), `bgcolor` on <body>, <table>,
  //   <thead>, <tbody>, <tfoot>, <tr>, <td> and <th>, and `fill` on an SVG
  //   element. Each applies where no author declaration of the property
  //   applies to the element (a style attribute or a rule wins over a
  //   hint), and color and fill are inherited from where they apply.
  // The author's declaration of prop that applies to el, lower-cased: null
  // for none, undefined where it can't be told (contrast's reading of the
  // cascade: !important, the style attribute, specificity and order).
  function __authorDecl(el, prop) {
    try {
      const d = contrast.authorDeclarationOf(el, prop);
      if (d && d.unknown) return undefined;
      return d ? String(d.value).trim().toLowerCase() : null;
    } catch {
      return undefined;
    }
  }
  const __HINT_BGCOLOR_TAGS = new Set([
    'body',
    'marquee',
    'table',
    'thead',
    'tbody',
    'tfoot',
    'tr',
    'td',
    'th'
  ]);
  const __HINT_SELECTOR = 'font[color], body[text], body[link], [bgcolor], [fill]';
  const __hintRootCache = new WeakMap();
  // Whether the element's document, or an open shadow root in it, holds
  // any presentational attribute at all: most pages hold none, and then
  // nothing here runs. A hint reaches across shadow boundaries, as color
  // inherits along the flat tree.
  function __treeHasHints(el) {
    let doc;
    try {
      doc = dom.ownerDocument(el);
    } catch {
      doc = null;
    }
    if (!doc) return false;
    if (__hintRootCache.has(doc)) return __hintRootCache.get(doc);
    let has = false;
    const visit = (root, depth) => {
      try {
        if (dom.querySelector(root, __HINT_SELECTOR)) has = true;
      } catch {
        // none read
      }
      if (has || depth > 20) return;
      // Shadow roots found for queries are reused (collectShadowRoots).
      let roots = __shadowRootsByRoot ? __shadowRootsByRoot.get(root) : null;
      if (!roots) {
        roots = [];
        try {
          for (const host of dom.querySelectorAll(root, '*')) {
            const sr = dom.shadowRoot(host);
            if (sr) roots.push(sr);
          }
        } catch {
          // none read
        }
      }
      for (const sr of roots) {
        visit(sr, depth + 1);
        if (has) return;
      }
    };
    visit(doc, 0);
    __hintRootCache.set(doc, has);
    return has;
  }
  // An element's parent in the flat tree: the slot it is assigned to, its
  // parent, or, at the top of a shadow tree, its host.
  function __flatParentElement(el) {
    let p = composedParent(el);
    for (let i = 0; p && dom.nodeType(p) !== 1 && i < 4; i++)
      p = dom.nodeType(p) === 11 ? composedParent(p) : null;
    return p && dom.nodeType(p) === 1 ? p : null;
  }
  // The nearest element at or above el in the flat tree that matches
  // selector, cached per selector for the elements on the way.
  const __flatHostCaches = new Map();
  function __flatClosest(el, selector) {
    let cache = __flatHostCaches.get(selector);
    if (!cache) {
      cache = new WeakMap();
      __flatHostCaches.set(selector, cache);
    }
    const way = [];
    let found = null;
    for (let cur = el, i = 0; cur && i < 100000; cur = __flatParentElement(cur), i++) {
      if (cache.has(cur)) {
        found = cache.get(cur);
        break;
      }
      way.push(cur);
      let match;
      try {
        match = dom.matches(cur, selector);
      } catch {
        match = false;
      }
      if (match) {
        found = cur;
        break;
      }
    }
    for (const w of way) cache.set(w, found);
    return found;
  }
  const __NOT_NAMED_COLORS = new RegExp(
    '^(currentcolor|inherit|initial|unset|revert|accentcolor|accentcolortext|activetext|' +
      'buttonborder|buttonface|buttontext|canvas|canvastext|field|fieldtext|graytext|' +
      'highlight|highlighttext|linktext|mark|marktext|selecteditem|selecteditemtext|' +
      'visitedtext|activeborder|activecaption|appworkspace|background|buttonhighlight|' +
      'buttonshadow|captiontext|inactiveborder|inactivecaption|inactivecaptiontext|' +
      'infobackground|infotext|menu|menutext|scrollbar|threeddarkshadow|threedface|' +
      'threedhighlight|threedlightshadow|threedshadow|window|windowframe|windowtext)$',
    'i'
  );
  // HTML's rules for parsing a legacy colour value, as rgb(): null where
  // the value is no colour (empty, or "transparent").
  function __legacyColor(raw) {
    let input = String(raw == null ? '' : raw).replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/g, '');
    if (!input || /^transparent$/i.test(input)) return null;
    const rgb = (r, g, b) => `rgb(${r}, ${g}, ${b})`;
    // Only CSS's named colors: not the other keywords a CSS color takes
    // (currentcolor, the system colors, the CSS-wide keywords), which the
    // hex rules below read as any other text.
    if (/^[a-z]+$/i.test(input) && !__NOT_NAMED_COLORS.test(input)) {
      const named = contrast.parseCssColorToRgba(input.toLowerCase());
      if (named) return rgb(named.r, named.g, named.b);
    }
    let m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(input);
    if (m) return rgb(...[m[1], m[2], m[3]].map((h) => parseInt(h + h, 16)));
    input = [...input]
      .map((ch) => (ch.codePointAt(0) > 0xffff ? '00' : ch))
      .join('')
      .slice(0, 128);
    if (input[0] === '#') input = input.slice(1);
    input = input.replace(/[^0-9a-f]/gi, '0');
    while (!input.length || input.length % 3) input += '0';
    let len = input.length / 3;
    let parts = [input.slice(0, len), input.slice(len, 2 * len), input.slice(2 * len)];
    if (len > 8) {
      parts = parts.map((p) => p.slice(len - 8));
      len = 8;
    }
    while (len > 2 && parts.every((p) => p[0] === '0')) {
      parts = parts.map((p) => p.slice(1));
      len -= 1;
    }
    if (len > 2) parts = parts.map((p) => p.slice(0, 2));
    return rgb(...parts.map((p) => parseInt(p, 16)));
  }
  // value with each var() in it replaced by the custom property's computed
  // value (or the var()'s fallback), as a browser substitutes them; value
  // as it is where it holds none, and null where one can't be resolved.
  function __substituteVars(cs, value) {
    if (!value || !value.includes('var(')) return value;
    let out = value;
    const one = /var\(\s*(--[\w-]+)\s*(?:,([^()]*))?\)/i;
    for (let i = 0; i < 20 && out.includes('var('); i++) {
      const m = one.exec(out);
      if (!m) return null;
      let v;
      try {
        v = String(cs.getPropertyValue(m[1]) || '').trim();
      } catch {
        v = '';
      }
      if (!v && m[2] !== undefined) v = m[2].trim();
      if (!v) return null;
      out = out.slice(0, m.index) + v + out.slice(m.index + m[0].length);
    }
    return out.includes('var(') ? null : out.trim().toLowerCase();
  }
  const __INHERIT_KEYWORDS = new Set(['inherit', 'unset']);
  // jsdom's own value of prop for an element, before any hint here.
  const __beforeHints = new WeakMap();
  function __unhinted(el, prop) {
    const own = __beforeHints.get(el);
    if (own && own[prop] !== undefined) return own[prop];
    return String(computedStyle(el)[prop] || '');
  }
  // The value of an inherited property (color or fill) that el takes from
  // a hint on an ancestor (host: the nearest element with that hint), or
  // null where el keeps jsdom's: el declares it itself, or jsdom's value
  // is not the one it inherited.
  function __inheritedHint(el, cs, prop, host) {
    if (!host || host === el) return null;
    const decl = __authorDecl(el, prop);
    if (decl === undefined) return null;
    if (
      decl !== null &&
      !__INHERIT_KEYWORDS.has(decl) &&
      !(prop === 'color' && decl === 'currentcolor')
    )
      return null;
    const parent = __flatParentElement(el);
    if (!parent) return null;
    // Resolve the elements between host and el from the top, so each
    // reads its parent's answer from the cache; where the parent's is
    // there already (a scan reads the page top down), they all are.
    if (!__styleCached(parent)) {
      const path = [];
      for (let p = parent, i = 0; p && p !== host && i < 10000; p = __flatParentElement(p), i++)
        path.push(p);
      for (let k = path.length - 1; k >= 0; k--) computedStyle(path[k]);
    }
    const pcs = computedStyle(parent);
    const was = __unhinted(parent, prop);
    const now = String(pcs[prop] || '');
    if (now === was || String(cs[prop] || '') !== was) return null;
    return now;
  }
  // color: revert and revert-layer, which jsdom leaves as the keyword, and
  // its elements' descendants inherit as is; once another property has
  // been read, jsdom gives them as transparent instead. The value they
  // take, as Chromium computes it: the browser's color for a link (or
  // <body link>'s), <mark> and form controls; for revert-layer on
  // <font color>, the hint, which is below every layer; else the parent's,
  // inherited. null where jsdom's value stands. Elements whose color is
  // set here are remembered, for their descendants.
  const __revertedColorEls = new WeakSet();
  function __revertedColor(el, cs, raw, tag, html) {
    const keyword = raw === 'revert' || raw === 'revert-layer';
    // jsdom 31 resolves the keyword itself, without the page's hints.
    if (!keyword && raw !== 'rgba(0, 0, 0, 0)' && !(__currentCssom(el) && __treeHasHints(el)))
      return null;
    const own = __authorDecl(el, 'color');
    const parent = __flatParentElement(el);
    let value = null;
    if (own === 'revert' || own === 'revert-layer') {
      const link = html && (tag === 'a' || tag === 'area') && dom.hasAttribute(el, 'href');
      if (link) {
        const doc = dom.ownerDocument(el);
        const body = doc ? dom.body(doc) : null;
        value =
          (body &&
            dom.hasAttribute(body, 'link') &&
            __legacyColor(dom.getAttribute(body, 'link'))) ||
          'rgb(0, 0, 238)';
      } else if (own === 'revert-layer' && html && tag === 'font' && dom.hasAttribute(el, 'color'))
        value = __legacyColor(dom.getAttribute(el, 'color'));
      else if (html && /^(mark|button|input|select|textarea)$/.test(tag)) value = 'rgb(0, 0, 0)';
    } else if (own === null || __INHERIT_KEYWORDS.has(own)) {
      // Inherited from an element set here, as jsdom inherits the keyword.
      if (!parent) return null;
      computedStyle(parent);
      if (!__revertedColorEls.has(parent)) return null;
    } else return null;
    if (!value) value = parent ? String(computedStyle(parent).color || '') : 'rgb(0, 0, 0)';
    if (!value) return null;
    __revertedColorEls.add(el);
    return value;
  }
  // An SVG paint, as getComputedStyle gives it: a color, none, or a
  // url() reference with its fallback (`url("#g") rgb(255, 0, 0)`); null
  // where the value is no paint.
  function __svgPaint(raw, currentColor) {
    const one = (v) => {
      if (/^currentcolor$/i.test(v)) return currentColor || null;
      if (/^none$/i.test(v)) return 'none';
      const rgba = contrast.parseCssColorToRgba(v);
      if (!rgba) return null;
      return rgba.a < 1
        ? `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, ${rgba.a})`
        : `rgb(${rgba.r}, ${rgba.g}, ${rgba.b})`;
    };
    const v = String(raw == null ? '' : raw).trim();
    const m = /^url\(\s*(?:"([^"]*)"|'([^']*)'|([^\s"'()]*))\s*\)\s*(.*)$/i.exec(v);
    if (!m) return one(v);
    const ref = `url("${m[1] ?? m[2] ?? m[3]}")`;
    if (!m[4]) return ref;
    const fallback = one(m[4].trim());
    return fallback ? `${ref} ${fallback}` : null;
  }
  // Values jsdom 31's own style sheet gives that differ from Chromium's and
  // from jsdom 29's, which the emulation models are built on: each applies
  // only where no author declaration sets the property.
  const __JSDOM_LINK_TEXT = 'rgb(0, 0, 255)';
  const __CHROMIUM_LINK_TEXT = 'rgb(0, 0, 238)';
  const __LINK_COLOR_PROPS = [
    ['-webkit-text-fill-color', 'webkitTextFillColor'],
    ['-webkit-text-stroke-color', 'webkitTextStrokeColor'],
    ['text-decoration-color', 'textDecorationColor'],
    ['text-emphasis-color', 'textEmphasisColor'],
    ['outline-color', 'outlineColor'],
    ['caret-color', 'caretColor'],
    ['column-rule-color', 'columnRuleColor'],
    ['border-top-color', 'borderTopColor'],
    ['border-right-color', 'borderRightColor'],
    ['border-bottom-color', 'borderBottomColor'],
    ['border-left-color', 'borderLeftColor']
  ];
  const __CONTROL_TAGS = new Set(['button', 'input', 'select', 'textarea']);
  const __UA_LINE_TAGS = new Set(['a', 'area', 'u', 'ins', 'del', 's', 'strike']);
  const __UA_COLOR_KEYWORDS = new Set([null, 'revert', 'revert-layer']);
  const __UA_COLORED_TAGS = new Set(['mark', 'button', 'input', 'select', 'textarea']);
  // Whether el's color is the browser's link color: in a link, with no
  // author color between it and the link but one that takes it back.
  function __uaLinkColored(el, html) {
    if (!html) return false;
    for (let cur = el, i = 0; cur && i < 10000; cur = __flatParentElement(cur), i++) {
      const t = String(dom.localName(cur) || '').toLowerCase();
      const decl = __authorDecl(cur, 'color');
      const isLink = (t === 'a' || t === 'area') && dom.hasAttribute(cur, 'href');
      if (isLink) return __UA_COLOR_KEYWORDS.has(decl);
      if (decl === undefined) return false;
      // revert on an element the browser's sheet doesn't color inherits.
      const reverts = (decl === 'revert' || decl === 'revert-layer') && !__UA_COLORED_TAGS.has(t);
      if (decl !== null && !__INHERIT_KEYWORDS.has(decl) && !reverts) return false;
    }
    return false;
  }
  function __noAuthor(el, ...props) {
    for (const prop of props) if (__authorDecl(el, prop) !== null) return false;
    return __authorDecl(el, 'all') === null;
  }
  function __jsdomUaFixes(el, cs, tag, html, rawColor, revertedColor, set) {
    if (!revertedColor && rawColor === __JSDOM_LINK_TEXT && __uaLinkColored(el, html)) {
      const doc = dom.ownerDocument(el);
      const body = doc ? dom.body(doc) : null;
      if (!(body && dom.hasAttribute(body, 'link'))) {
        set('color', __CHROMIUM_LINK_TEXT);
        for (const [prop, camel] of __LINK_COLOR_PROPS) {
          if (String(cs[camel] || cs.getPropertyValue?.(prop) || '').trim() !== __JSDOM_LINK_TEXT)
            continue;
          set(prop, __CHROMIUM_LINK_TEXT);
          set(camel, __CHROMIUM_LINK_TEXT);
        }
      }
    }
    // An empty shadow list, which jsdom 31 computes as its color and none.
    const shadow = String(cs.boxShadow || '').trim();
    if (shadow !== 'none' && /(^|\s)none(\s|$)/i.test(shadow) && !shadow.includes(',')) {
      set('box-shadow', 'none');
      set('boxShadow', 'none');
    }
    // Lines from the browser's sheet (links, <u>, <del>…), which the
    // emulation reads from the element itself.
    const line = String(cs.textDecorationLine || '')
      .trim()
      .toLowerCase();
    if (
      html &&
      line &&
      line !== 'none' &&
      __UA_LINE_TAGS.has(tag) &&
      __noAuthor(el, 'text-decoration-line', 'text-decoration')
    ) {
      set('text-decoration-line', 'none');
      set('textDecorationLine', 'none');
    }
    // A form control's own background and border, which the emulation
    // paints from its model of the browser.
    if (html && __CONTROL_TAGS.has(tag)) {
      const bg = String(cs.backgroundColor || '').trim();
      if (bg && bg !== 'rgba(0, 0, 0, 0)' && __noAuthor(el, 'background-color', 'background')) {
        set('background-color', 'rgba(0, 0, 0, 0)');
        set('backgroundColor', 'rgba(0, 0, 0, 0)');
      }
      for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
        const camel = 'border' + side + 'Color';
        const prop = 'border-' + side.toLowerCase() + '-color';
        const value = String(cs[camel] || '').trim();
        if (
          value &&
          value !== String(cs.color || '').trim() &&
          __noAuthor(el, prop, 'border-color', 'border', 'border-' + side.toLowerCase())
        ) {
          set(prop, String(cs.color || ''));
          set(camel, String(cs.color || ''));
        }
      }
    }
    // An inline <svg>, which jsdom 31 clips as the browser's sheet says
    // and the emulation lets overflow.
    if (
      tag === 'svg' &&
      dom.namespaceURI(el) === 'http://www.w3.org/2000/svg' &&
      String(cs.overflowX || '').trim() === 'hidden' &&
      __noAuthor(el, 'overflow', 'overflow-x', 'overflow-y')
    ) {
      for (const [prop, camel] of [
        ['overflow', 'overflow'],
        ['overflow-x', 'overflowX'],
        ['overflow-y', 'overflowY']
      ]) {
        set(prop, 'visible');
        set(camel, 'visible');
      }
    }
  }
  function __jsdomStyleFixesOf(el, cs) {
    let out = null;
    const set = (prop, value) => {
      if (!out) out = new Map();
      out.set(prop, value);
    };
    const tag = String(dom.localName(el) || '').toLowerCase();
    const html = dom.namespaceURI(el) === 'http://www.w3.org/1999/xhtml';
    const norm = (v) =>
      String(v || '')
        .trim()
        .toLowerCase();
    // Read before any other property: jsdom turns a color it can't resolve
    // transparent once another one has been read (__revertedColor).
    const rawColor = norm(cs.color);
    const revertedColor = __revertedColor(el, cs, rawColor, tag, html);
    if (revertedColor) {
      set('color', revertedColor);
      set('-webkit-text-fill-color', revertedColor);
      set('webkitTextFillColor', revertedColor);
    }
    if (__currentCssom(el)) __jsdomUaFixes(el, cs, tag, html, rawColor, revertedColor, set);

    // overflow
    const lx = norm(cs.overflowX);
    const ly = norm(cs.overflowY);
    const short = norm(cs.overflow);
    // jsdom computes custom properties but substitutes none: a value that
    // holds a var() is read with them (__substituteVars), and one that
    // can't be resolved is invalid at computed-value time, which makes it
    // the initial value, visible.
    const sx = __substituteVars(cs, lx);
    const sy = __substituteVars(cs, ly);
    const ss = __substituteVars(cs, short);
    {
      // `overlay` is an alias of `auto` (CSS Overflow 3).
      const canon = (v) => (v === null ? 'visible' : v === 'overlay' ? 'auto' : v);
      let x = canon(sx);
      let y = canon(sy);
      const sv = canon(ss);
      const words =
        sv && !/^(inherit|initial|unset|revert|revert-layer)$/.test(sv)
          ? sv.split(/\s+/).map(canon)
          : null;
      if (words && words.length <= 2) {
        if (!x || x === 'visible') x = words[0];
        if (!y || y === 'visible') y = words[1] || words[0];
      }
      // Form controls, as Chromium computes them: a <textarea> always
      // scrolls where it would show its overflow; a drop-down <select>
      // clips, whatever the page sets; a list box (multiple, or a size
      // above 1) takes overflow-x hidden and overflow-y scroll from the
      // browser's style where no author declaration sets them.
      if (html && tag === 'textarea') {
        if (x === 'visible') x = 'auto';
        if (y === 'visible') y = 'auto';
      } else if (html && tag === 'select') {
        const size = selectSizeOf(el);
        if (!dom.hasAttribute(el, 'multiple') && !(size !== null && size > 1)) {
          x = 'clip';
          y = 'clip';
        } else if (__authorDecl(el, 'overflow') === null) {
          if (__authorDecl(el, 'overflow-x') === null) x = 'hidden';
          if (__authorDecl(el, 'overflow-y') === null) y = 'scroll';
        }
      }
      const hides = (v) => !!v && v !== 'visible' && v !== 'clip';
      if (hides(x) || hides(y)) {
        if (x === 'visible') x = 'auto';
        else if (x === 'clip') x = 'hidden';
        if (y === 'visible') y = 'auto';
        else if (y === 'clip') y = 'hidden';
      }
      if (x !== lx) set('overflow-x', x);
      if (y !== ly) set('overflow-y', y);
      if (
        x === lx &&
        y === ly &&
        short !== (x === y ? x : x + ' ' + y) &&
        (short || x !== 'visible' || y !== 'visible')
      )
        set('overflow', x === y ? x : x + ' ' + y);
    }

    // <marquee hidden>: drawn inline-block by the browser's style, which
    // `revert` goes back to; `unset` and `initial` make it inline.
    if (
      html &&
      tag === 'marquee' &&
      String(cs.display || '') === 'none' &&
      dom.hasAttribute(el, 'hidden') &&
      String(dom.getAttribute(el, 'hidden') || '')
        .trim()
        .toLowerCase() !== 'until-found'
    ) {
      let decl = __authorDecl(el, 'display');
      if (decl === null) decl = __authorDecl(el, 'all');
      if (decl === null || decl === 'revert' || decl === 'revert-layer')
        set('display', 'inline-block');
      else if (decl === 'unset' || decl === 'initial') set('display', 'inline');
    }

    // Presentational hints
    if (!__treeHasHints(el)) return out;
    const ns = dom.namespaceURI(el);
    const before = {};
    // color: <font color>, <body text>, and <body link> on a link no
    // author rule colors.
    // The nearest element that can set a color hint: a link's color is the
    // browser's (or <body link>'s), whatever is around it.
    let color = null;
    const colorHost = revertedColor
      ? null
      : __flatClosest(el, 'font[color], body[text], a[href], area[href]');
    if (colorHost === el) {
      if (__authorDecl(el, 'color') === null && __authorDecl(el, 'all') === null) {
        if (html && tag === 'font') color = __legacyColor(dom.getAttribute(el, 'color'));
        else if (html && tag === 'body') color = __legacyColor(dom.getAttribute(el, 'text'));
        else if (html) {
          const doc = dom.ownerDocument(el);
          const body = doc ? dom.body(doc) : null;
          if (body && dom.hasAttribute(body, 'link'))
            color = __legacyColor(dom.getAttribute(body, 'link'));
        }
      }
    } else if (colorHost) {
      color = __inheritedHint(el, cs, 'color', colorHost);
    }
    if (color && color !== String(cs.color || '')) {
      before.color = String(cs.color || '');
      set('color', color);
      // -webkit-text-fill-color follows color where the page sets none.
      const fill = String(cs.webkitTextFillColor || '');
      if (fill === before.color) {
        set('-webkit-text-fill-color', color);
        set('webkitTextFillColor', color);
      }
    }
    // background-color: bgcolor, where no author background applies.
    if (html && __HINT_BGCOLOR_TAGS.has(tag) && dom.hasAttribute(el, 'bgcolor')) {
      const bg = __legacyColor(dom.getAttribute(el, 'bgcolor'));
      if (
        bg &&
        __authorDecl(el, 'background-color') === null &&
        __authorDecl(el, 'background') === null &&
        __authorDecl(el, 'all') === null
      )
        set('background-color', bg);
    }
    // fill: the SVG presentation attribute, inherited.
    if (ns === 'http://www.w3.org/2000/svg') {
      let fill = null;
      const fillDecl = __authorDecl(el, 'fill');
      if (fillDecl === null && dom.hasAttribute(el, 'fill') && __authorDecl(el, 'all') === null)
        fill = __svgPaint(dom.getAttribute(el, 'fill'), color || String(cs.color || ''));
      // No fill of its own, or one that is no paint (ignored, as an invalid
      // presentation attribute is): inherited.
      if (!fill && (fillDecl === null || (fillDecl && __INHERIT_KEYWORDS.has(fillDecl)))) {
        const parent = __flatParentElement(el);
        const host = parent ? __flatClosest(parent, '[fill]') : null;
        if (host && dom.namespaceURI(host) === 'http://www.w3.org/2000/svg')
          fill = __inheritedHint(el, cs, 'fill', host);
      }
      if (fill && fill !== String(cs.fill || '')) {
        before.fill = String(cs.fill || '');
        set('fill', fill);
      }
    }
    if (before.color !== undefined || before.fill !== undefined) __beforeHints.set(el, before);
    return out;
  }

  // Whether computedStyle has el's style in this scan's cache.
  function __styleCached(el) {
    try {
      const map = __computedStyleCacheByScope && __computedStyleCacheByScope.get(__getScopeObj());
      return !!map && map.has(el);
    } catch {
      return false;
    }
  }

  const computedStyle = (el) => {
    // Per-run memoization scoped by *helper scope* (root/document), to ensure
    // style caching does not bleed across helper instances with different roots.
    // This aligns with eligibility cache scoping semantics locked by checks.
    const scope = __getScopeObj();

    let map = null;

    try {
      if (__computedStyleCacheByScope && scope && el && typeof el === 'object') {
        map = __computedStyleCacheByScope.get(scope) || null;
        if (map && map.has(el)) {
          __perfInc('computedStyle.hit');
          const c = map.get(el);
          return c && typeof c === 'object' ? c : {};
        }
      }
    } catch {
      /* ignore */
    }

    __perfInc('computedStyle.miss');
    let cs;
    // jsdom can't compute the style of a formula (<math>): reading it, or a
    // property of an element inside it, throws, and which one throws changes
    // as the page is read. Without a layout, every element of a formula takes
    // the style of the element around it, so each rule and each scan sees the
    // same one. A browser computes a formula's style, and reads it as any
    // other.
    const math = brokenMathRoot(el);
    if (math) {
      let around = null;
      try {
        around = dom.parentElement(math);
      } catch {
        /* none */
      }
      cs = around ? computedStyle(around) : {};
    } else {
      try {
        const w = realmWindow || window;
        cs = w && w.getComputedStyle ? w.getComputedStyle(el) : (el && dom.get(el, 'style')) || {};
      } catch {
        cs = {};
      }
      // Without a layout (jsdom): an element deep in the page reads its
      // inherited values with the elements above it resolved first
      // (withInheritedWarmUp), and the layered and conditional rules jsdom
      // leaves out apply (layeredOverridesOf).
      try {
        if (cs && isElement(el)) {
          const doc = dom.ownerDocument(el);
          if (doc && !__layoutByDoc.has(doc)) __layoutByDoc.set(doc, hasLayoutOf(el));
          if (doc && !__layoutByDoc.get(doc)) {
            const chunk = ancestorChunk(el);
            if (chunk && chunk.depth > __WARM_UP_DEPTH) cs = withInheritedWarmUp(cs, el);
            const overrides = layeredOverridesOf(el);
            if (overrides) cs = withLayeredOverrides(cs, overrides);
            const fixes = __jsdomStyleFixesOf(el, cs);
            if (fixes) cs = withLayeredOverrides(cs, fixes);
          }
        }
      } catch {}
    }

    try {
      if (__computedStyleCacheByScope && scope && el && typeof el === 'object') {
        if (!map) {
          map = __computedStyleCacheByScope.get(scope) || null;
          if (!map) {
            map = new WeakMap();
            __computedStyleCacheByScope.set(scope, map);
          }
        }
        map.set(el, cs);
      }
    } catch {
      __perfInc('computedStyle.nocache');
    }

    return cs && typeof cs === 'object' ? cs : {};
  };

  // The hidden attribute hides through the UA style sheet's
  // `[hidden] { display: none }`, which author CSS can override: a
  // `<span hidden style="display:inline">` is rendered, and browsers expose
  // it (Chromium names a button from it). So `hidden` counts as hiding only
  // while the element's computed display is none, or when no computed style
  // can be read. jsdom applies the UA rule too, so it agrees, but for a
  // <marquee hidden>, which Chromium draws (__jsdomStyleFixesOf).
  // `hidden="until-found"` hides through content-visibility instead, so it
  // hides its descendants where content-visibility would (below).
  const hasEffectiveHiddenAttr = (el) => {
    if (!(dom.get(el, 'hasAttribute') && dom.hasAttribute(el, 'hidden'))) return false;
    let display;
    try {
      display = String(computedStyle(el).display || '');
    } catch {
      display = '';
    }
    // hidden="until-found" hides through content-visibility, which has no
    // effect on a display: inline or contents box (see
    // contentVisibilityHidesContents below): the link in
    // <span hidden="until-found"><a href="#">terms</a></span> is drawn and
    // Tab reaches it in Chromium. Where display can't be read, it hides.
    if (
      String(dom.getAttribute(el, 'hidden') || '')
        .trim()
        .toLowerCase() === 'until-found'
    )
      return display !== 'inline' && display !== 'contents';
    return !display || display === 'none';
  };

  // content-visibility only takes effect on an element that can have size
  // containment, which a non-atomic inline box (display: inline) or a box
  // that isn't generated (display: contents) can't: a
  // `<span style="content-visibility:hidden">` still renders its text, and
  // Chromium names a button from it. So it hides an element's contents only
  // when its display allows it.
  const contentVisibilityHidesContents = (cs) => {
    if (!cs || cs.contentVisibility !== 'hidden') return false;
    const display = String(cs.display || '');
    return display !== 'inline' && display !== 'contents';
  };

  // The document and each open shadow root in it, nested ones included,
  // found once per run (the style sheets are read from the same list).
  // The layer the console helpers draw in (highlight(), inspect()) is the
  // engine's own, not the page's.
  function documentRoots() {
    let roots;
    try {
      roots = __domSharedCache.documentRoots || null;
    } catch {
      roots = null;
    }
    if (roots) return roots;
    roots = document ? [document] : [];
    for (let i = 0; i < roots.length; i++) {
      let els;
      try {
        els = dom.querySelectorAll(roots[i], '*');
      } catch {
        els = [];
      }
      for (const el of els) {
        if (dom.hasAttribute(el, 'data-surea11y-highlights')) continue;
        const sr = dom.shadowRoot(el);
        if (sr) roots.push(sr);
      }
    }
    try {
      __domSharedCache.documentRoots = roots;
    } catch {}
    return roots;
  }

  // Whether `node` contains the modal dialog `d` in the flat tree: a light
  // DOM ancestor of it, or the host (or an ancestor of the host) of the
  // shadow tree it is in.
  const containsModal = (node, d) => {
    if (dom.get(node, 'contains') && dom.contains(node, d)) return true;
    try {
      if (dom.getRootNode(d) === document) return false;
    } catch {}
    return ancestorsIncludingSelf(d).indexOf(node) !== -1;
  };

  const getOpenModalDialogs = () => {
    // Per-run memoization of open modal dialogs (document-scoped).
    // Safe under engine constraints (no DOM mutation during a run); deterministic.
    if (!document || !dom.get(document, 'querySelectorAll')) return [];
    if (!__openModalDialogsByDoc) {
      __perfInc('modalDialogs.nocache');
    }
    try {
      if (__openModalDialogsByDoc) {
        const cached = __openModalDialogsByDoc.get(document);
        if (cached) {
          __perfInc('modalDialogs.hit');
          return cached;
        }
        __perfInc('modalDialogs.miss');
      }
    } catch {
      __perfInc('modalDialogs.nocache');
    }

    // A <dialog> opened with showModal() matches :modal in every current
    // engine, whether or not it carries aria-modal; HTML then makes the rest
    // of the document inert ("blocked by a modal dialog"). That is the whole
    // answer: a dialog opened with the open attribute or show() leaves the
    // page reachable by keyboard and in the accessibility tree,
    // aria-modal="true" or not, so treating it as modal would hide a live
    // page from every rule. A DOM without a top layer (jsdom: no
    // showModal(), :modal never matches) can't open a modal dialog, so
    // nothing there is behind one, unless engineOptions.assumeModal takes an
    // open dialog with aria-modal="true" as modal there.
    // The whole document is searched, not the scan's scope: a modal outside
    // a scoped scan still blocks what is inside it. Open shadow roots are
    // searched too: a dialog opened with showModal() in a shadow tree is in
    // the top layer and blocks the rest of the document all the same.
    let hasTopLayer;
    try {
      const view = window || dom.defaultView(document);
      const proto = view && view.HTMLDialogElement && view.HTMLDialogElement.prototype;
      hasTopLayer = !!proto && typeof proto.showModal === 'function';
      if (hasTopLayer) dom.querySelectorAll(document, 'dialog:modal');
    } catch {
      hasTopLayer = false;
    }
    let list = [];
    const sel = hasTopLayer
      ? 'dialog:modal'
      : assumeModal
        ? 'dialog[open][aria-modal="true"]'
        : null;
    for (const root of sel ? documentRoots() : []) {
      try {
        for (const el of dom.querySelectorAll(root, sel)) {
          if (list.indexOf(el) === -1) list.push(el);
        }
      } catch {
        /* ignore */
      }
    }

    try {
      if (__openModalDialogsByDoc) __openModalDialogsByDoc.set(document, list);
    } catch {
      /* ignore */
    }

    return list;
  };

  // The open modal dialogs whose content is live: the topmost one, the last
  // in the top layer, since HTML makes every other one inert under it ("blocked
  // by a modal dialog"). No DOM API gives the top layer's order, and :modal
  // matches every dialog in it, so the topmost is found as frame-scan.js finds
  // it: the browser hit-tests nothing inert, and the topmost dialog's backdrop
  // covers the rest, so a point at each dialog's centre lands in the topmost.
  // A modal dialog inside another is its own layer: when it is the topmost,
  // the outer one's content around it is inert, so a point that lands in it
  // is not in the outer one.
  // Where that tells none apart (one dialog, no layout, as in jsdom with
  // assumeModal, or a topmost dialog the pointer passes through) every open
  // one counts. Worked out once per run, with the open dialogs.
  const __topModalsByList = new WeakMap();
  const getTopModalDialogs = () => {
    const modals = getOpenModalDialogs();
    if (modals.length < 2) return modals;
    try {
      const cached = __topModalsByList.get(modals);
      if (cached) return cached;
    } catch {}
    const view = window || dom.defaultView(document);
    const width = (view && view.innerWidth) || 0;
    const height = (view && view.innerHeight) || 0;
    const top =
      !width || !height
        ? []
        : modals.filter((d) => {
            try {
              const r = dom.getBoundingClientRect(d);
              if (!r || !r.width || !r.height) return false;
              const x = Math.min(Math.max(r.left + r.width / 2, 0), width - 1);
              const y = Math.min(Math.max(r.top + r.height / 2, 0), height - 1);
              const hit = dom.elementFromPoint(document, x, y);
              if (!hit) return false;
              // A hit in a shadow tree is retargeted to its host.
              const holds = (m) =>
                hit === m ||
                dom.contains(m, hit) ||
                (!!dom.shadowRoot(hit) && containsModal(hit, m));
              // A hit in an open modal nested in `d` is in that one, not in
              // `d`: with the inner one on top, the rest of `d` is inert.
              return (
                holds(d) &&
                !modals.some(
                  (m) => m !== d && containsModal(d, m) && (hit === m || dom.contains(m, hit))
                )
              );
            } catch {
              return false;
            }
          });
    const out = top.length ? top : modals;
    try {
      __topModalsByList.set(modals, out);
    } catch {}
    return out;
  };

  // Whether `el` is behind an open modal dialog, which the browser makes
  // inert: a modal dialog is open (getOpenModalDialogs) and `el` is in none
  // of the topmost ones (getTopModalDialogs) by the flat tree, so content of
  // a shadow root inside the dialog counts as in it, and contains none
  // (<body>, a wrapper: a container of the dialog is not what is blocked).
  // A dialog under the topmost one is inert with all it holds. Such an
  // element is out of the accessibility tree (isAccTreeEligible's
  // `modalInert`) and takes no focus (getFocusableInfo).
  function isModalInert(el) {
    if (!isElement(el)) return false;
    const openModals = getTopModalDialogs();
    if (!openModals.length) return false;
    const chain = ancestorsIncludingSelf(el);
    return !openModals.some((d) => chain.indexOf(d) !== -1 || containsModal(el, d));
  }

  // Flat-tree (composed) parent: a distributed/slotted node's real rendered
  // parent is the <slot> it's assigned to, NOT its own light-DOM parentNode
  // (parentNode is unaffected by slot assignment and stays truthy for any
  // normally-connected slotted element). Checking parentNode first would mean
  // the assignedSlot branch never fires for the common case of a real,
  // connected slotted child, silently treating it as if it rendered under
  // its light-DOM parent instead of the shadow-tree container it's actually
  // distributed into. assignedSlot must be checked first; parentNode only
  // applies to nodes that aren't currently distributed through a slot. Once
  // climbing reaches a ShadowRoot itself (parentNode is null there), `.host`
  // is the shadow host element directly, not `getRootNode({composed:true})`, which
  // resolves all the way to the top-level document, skipping past the
  // immediate shadow boundary this function is trying to climb out of one
  // level at a time.
  const composedParent = (n) => {
    if (!n) return null;
    if (dom.assignedSlot(n)) return dom.assignedSlot(n);
    if (dom.parentNode(n)) return dom.parentNode(n);
    return dom.host(n) || null;
  };
  // An element's child nodes (elements and text) in the flat tree, as the
  // page renders them: a shadow host's are its shadow root's, and a <slot>
  // stands for the nodes assigned to it, or for its own children (its
  // fallback content) when none is. Any assigned node, white-space text
  // included, keeps the fallback from rendering, as in browsers.
  const flatChildNodes = (el, depth = 0) => {
    const out = [];
    if (!el || depth > 20) return out;
    let from = el;
    try {
      if (dom.nodeType(el) === 1 && dom.shadowRoot(el)) from = dom.shadowRoot(el);
    } catch {}
    for (let c = dom.firstChild(from); c; c = dom.nextSibling(c)) {
      if (dom.nodeType(c) !== 1 || String(dom.localName(c)) !== 'slot') {
        if (dom.nodeType(c) === 1 || dom.nodeType(c) === 3) out.push(c);
        continue;
      }
      let assigned;
      try {
        assigned =
          typeof dom.get(c, 'assignedNodes') === 'function'
            ? dom.assignedNodes(c, { flatten: true })
            : [];
      } catch {
        assigned = [];
      }
      if (assigned.length) {
        for (const a of assigned) {
          if (dom.nodeType(a) === 1 || dom.nodeType(a) === 3) out.push(a);
        }
      } else out.push(...flatChildNodes(c, depth + 1));
    }
    return out;
  };

  // Page text quoted in a message, cut to `max` characters with an ellipsis,
  // never splitting a surrogate pair: a 1 MB label or address would
  // otherwise be copied whole into the summary, its parameters and every
  // report.
  const quoteText = (value, max = 120) => {
    const v = String(value == null ? '' : value);
    if (v.length <= max) return v;
    const code = v.charCodeAt(max - 2);
    return v.slice(0, code >= 0xd800 && code <= 0xdbff ? max - 2 : max - 1) + '…';
  };

  // Items listed in a message: the first five, then an ellipsis, so an
  // attribute naming hundreds of ids doesn't put every one in the hint.
  // `show` turns an item into its text, and only for those shown.
  const shortList = (items, show = (x) => x, max = 5) => {
    const shown = items.slice(0, max).map(show).join(', ');
    return items.length > max ? `${shown}, …` : shown;
  };

  // An element's child elements in the flat tree (flatChildNodes).
  const flatChildElements = (el) => flatChildNodes(el).filter((n) => dom.nodeType(n) === 1);

  // The element a node renders in: its parent element in the flat tree,
  // through an assigned slot and past any <slot> or shadow root on the way.
  // undefined for a child of a shadow host that no slot takes, which is not
  // rendered; null at the top.
  const flatParentElement = (n) => {
    if (!n) return null;
    const parent = dom.parentNode(n);
    try {
      if (parent && dom.nodeType(parent) === 1 && dom.shadowRoot(parent) && !dom.assignedSlot(n))
        return undefined;
    } catch {}
    let p = composedParent(n);
    for (let guard = 0; p && guard < 100; guard++) {
      if (dom.nodeType(p) === 1 && String(dom.localName(p)) !== 'slot') return p;
      p = composedParent(p);
    }
    return null;
  };

  // How far up the flat tree a walk from an element goes: far past any
  // nesting a browser renders (Chromium's parser stops nesting at 512),
  // a bound on the time a hostile page can cost, not a limit a real page
  // meets. An element deeper than this is one whose ancestors beyond it the
  // engine has not seen (hasTruncatedAncestorWalk).
  const ANCESTOR_WALK_LIMIT = 10000;
  // Each node keeps the first ANCESTOR_CHUNK nodes of its chain, itself
  // first, and where the chain goes on, the node it goes on from (`next`)
  // and how long it is in all (`depth`). A chunk is built from its parent's,
  // so each node's parent is read once per run, and the memory kept is at
  // most ANCESTOR_CHUNK entries a node however deep the page is.
  const ANCESTOR_CHUNK = 200;

  const makeAncestorChunk = (node, base) => {
    const out = [node];
    if (base) for (let k = 0; k < base.length && k < ANCESTOR_CHUNK - 1; k++) out.push(base[k]);
    out.next = base ? (base.length >= ANCESTOR_CHUNK ? base[ANCESTOR_CHUNK - 1] : base.next) : null;
    out.depth = base ? base.depth + 1 : 1;
    return out;
  };

  const ancestorChunk = (n) => {
    if (!n) return null;
    try {
      if (
        __ancestorsIncludingSelfCache &&
        typeof __ancestorsIncludingSelfCache.get === 'function'
      ) {
        const cached = __ancestorsIncludingSelfCache.get(n);
        if (cached) {
          __perfInc('ancestorsIncludingSelf.hit');
          return cached;
        }
        __perfInc('ancestorsIncludingSelf.miss');
        // The ancestors on the way up that have no chunk yet get theirs too.
        const path = [];
        let base = null;
        for (let cur = n; cur; cur = composedParent(cur)) {
          const known = cur === n ? null : __ancestorsIncludingSelfCache.get(cur);
          if (known) {
            base = known;
            break;
          }
          path.push(cur);
          // Far deeper than the limit: the rest is not read, and the chain
          // counts as going on past it.
          if (path.length > ANCESTOR_WALK_LIMIT * 10) {
            base = Object.assign([], { next: null, depth: Infinity });
            break;
          }
        }
        for (let i = path.length - 1; i >= 0; i--) {
          base = makeAncestorChunk(path[i], base);
          __ancestorsIncludingSelfCache.set(path[i], base);
        }
        return base;
      }
    } catch {
      /* fall through */
    }
    return null;
  };

  // The node and its ancestors in the flat tree, nearest first, up to
  // ANCESTOR_WALK_LIMIT of them; `truncated` when there are more. Within
  // one chunk (nearly every page) it is the kept array itself.
  const ancestorsIncludingSelf = (n) => {
    if (!n) return [];
    const head = ancestorChunk(n);
    if (head) {
      if (!head.next) return head;
      const out = head.slice();
      for (let nx = head.next; nx;) {
        const chunk = ancestorChunk(nx);
        if (!chunk) break;
        for (let k = 0; k < chunk.length; k++) {
          if (out.length >= ANCESTOR_WALK_LIMIT) {
            out.truncated = true;
            __perfInc('ancestorsIncludingSelf.truncated');
            return out;
          }
          out.push(chunk[k]);
        }
        nx = chunk.next;
      }
      return out;
    }

    __perfInc('ancestorsIncludingSelf.nocache');
    const out = [];
    let cur = n;
    while (cur && out.length < ANCESTOR_WALK_LIMIT) {
      out.push(cur);
      cur = composedParent(cur);
    }
    if (cur) {
      out.truncated = true;
      __perfInc('ancestorsIncludingSelf.truncated');
    }
    return out;
  };

  // Whether the walk up from this node stopped at ANCESTOR_WALK_LIMIT
  // short of the root. A rule cannot see this, so normalization uses it to
  // decide how much confidence an occurrence on that node deserves.
  function hasTruncatedAncestorWalk(node) {
    try {
      if (!node || typeof node !== 'object') return false;
      const head = ancestorChunk(node);
      if (head) return head.depth > ANCESTOR_WALK_LIMIT;
      return ancestorsIncludingSelf(node).truncated === true;
    } catch {
      return false;
    }
  }
  // Defined, not assigned, as each key the engine sets on its functions
  // (round 12, F12-4).
  Object.defineProperty(hasTruncatedAncestorWalk, 'limit', {
    value: ANCESTOR_WALK_LIMIT,
    writable: true,
    enumerable: true,
    configurable: true
  });

  function getClosestMap(el) {
    try {
      if (!isElement(el)) return null;
      return dom.get(el, 'closest') ? dom.closest(el, 'map') : null;
    } catch {
      return null;
    }
  }

  // Image maps. An <img usemap> uses the first <map> in its own tree (the
  // document, or the shadow root both are in) whose id or name is the text
  // after the "#", compared exactly: HTML's rules for parsing a hash-name
  // reference, with the value starting with "#", as Chromium requires.
  // Indexed once per tree for the run.
  const __imageMapIndexByTree = new Map();
  function imageMapIndexFor(tree) {
    let idx = __imageMapIndexByTree.get(tree);
    if (idx) return idx;
    idx = new Map();
    __imageMapIndexByTree.set(tree, idx);
    try {
      const byName = new Map();
      for (const m of [...dom.querySelectorAll(tree, 'map')]) {
        for (const attr of ['id', 'name']) {
          const v = dom.getAttribute(m, attr);
          if (v && !byName.has(v)) byName.set(v, m);
        }
      }
      for (const img of [...dom.querySelectorAll(tree, 'img[usemap]')]) {
        const ref = String(dom.getAttribute(img, 'usemap') || '');
        if (ref.charAt(0) !== '#' || ref.length < 2) continue;
        const map = byName.get(ref.slice(1));
        if (!map) continue;
        if (!idx.has(map)) idx.set(map, []);
        idx.get(map).push(img);
      }
    } catch {
      // an unreadable tree uses no map
    }
    return idx;
  }

  // The <img> elements using a <map>, in tree order; [] for a map no image uses.
  function getImagesUsingMap(map) {
    if (!isElement(map)) return [];
    let root;
    try {
      root = dom.getRootNode(map);
    } catch {
      root = null;
    }
    const tree = root && typeof dom.get(root, 'querySelectorAll') === 'function' ? root : document;
    if (!tree) return [];
    return (imageMapIndexFor(tree).get(map) || []).slice();
  }

  // HTML makes the button a customizable <select> draws itself with inert:
  // "If a button element is the first child which is an element of a select
  // element, then it is inert." It is not a control of its own; the select
  // is. Only the button is named, so what an author puts inside it is
  // still judged.
  function isSelectButton(node) {
    const HTML_NS = 'http://www.w3.org/1999/xhtml';
    if (dom.localName(node) !== 'button' || dom.namespaceURI(node) !== HTML_NS) return false;
    const parent = dom.parentElement(node);
    return (
      !!parent &&
      dom.localName(parent) === 'select' &&
      dom.namespaceURI(parent) === HTML_NS &&
      dom.firstElementChild(parent) === node
    );
  }

  // Whether something holds for a node or any of its ancestors in the flat
  // tree, where `own(n, parent)` says whether it holds at n: kept per node
  // for the run, so each ancestor is asked once however deep the page is.
  function holdsUpFlatTree(cache, node, own) {
    const path = [];
    let cur = node;
    let held = false;
    while (cur) {
      if (cache.has(cur)) {
        held = cache.get(cur);
        break;
      }
      path.push(cur);
      cur = composedParent(cur);
    }
    for (let i = path.length - 1; i >= 0; i--) {
      if (!held) held = own(path[i], i + 1 < path.length ? path[i + 1] : cur) === true;
      cache.set(path[i], held);
    }
    return held;
  }

  const __inertAttrUp = new WeakMap();
  const inertAttrUp = (node) =>
    holdsUpFlatTree(
      __inertAttrUp,
      node,
      (n) => isElement(n) && !!dom.get(n, 'hasAttribute') && dom.hasAttribute(n, 'inert')
    );

  function hasBlockingInert(node) {
    if (!isElement(node)) return false;
    if (embeddedInert) return true;
    if (isSelectButton(node)) return true;

    const tag = (dom.tagName(node) || '').toLowerCase();
    if (tag !== 'area') return inertAttrUp(node);

    // <area>/<map> generate no box, so a real browser's image-map
    // hit-testing sits outside the pipeline inert operates on. Verified
    // against Chromium and Firefox: inert on the area or its map does
    // not remove it from the tab order. Only inert on a genuine ancestor
    // of the <img>+<map> pairing does.
    const mapEl = getClosestMap(node);
    for (let a = composedParent(node); a; a = composedParent(a)) {
      if (a === mapEl) {
        const above = composedParent(a);
        return !!above && inertAttrUp(above);
      }
      if (isElement(a) && dom.get(a, 'hasAttribute') && dom.hasAttribute(a, 'inert')) return true;
    }
    return false;
  }

  const trim = (v) => (v == null ? '' : String(v)).trim();

  const getAttr = (el, name) => {
    try {
      return el && dom.get(el, 'getAttribute') ? dom.getAttribute(el, name) : null;
    } catch {
      return null;
    }
  };

  // HTML's rules for parsing integers, as browsers read tabindex: ASCII
  // whitespace, an optional sign, then digits, the rest ignored ("-1x" is
  // -1, "1.5" is 1); null when there are no digits (a leading no-break
  // space included).
  function parseHtmlInteger(raw) {
    const m = /^[\t\n\f\r ]*([+-]?)([0-9]+)/.exec(String(raw == null ? '' : raw));
    if (!m) return null;
    const n = parseInt(m[2], 10);
    const v = m[1] === '-' ? -n || 0 : n;
    // A reflected `long` (tabIndex) ignores a value outside its 32-bit
    // range, as if the attribute were missing (HTML, Reflecting content
    // attributes in IDL attributes).
    return v < -2147483648 || v > 2147483647 ? null : v;
  }

  // HTML's rules for parsing non-negative integers, as browsers read a
  // <select>'s size and a cell's colspan and rowspan: parseHtmlInteger's
  // reading, null for a negative value, and no range limit, which each
  // attribute applies its own way (selectSizeOf, tableCellSpanOf).
  function parseHtmlNonNegativeInteger(raw) {
    const m = /^[\t\n\f\r ]*([+-]?)([0-9]+)/.exec(String(raw == null ? '' : raw));
    if (!m) return null;
    const n = parseInt(m[2], 10);
    if (m[1] === '-' && n !== 0) return null;
    return n;
  }

  // A <select>'s size as Chromium draws it: a value up to 4294967295 (an
  // unsigned long), a larger one ignored as if missing. Chromium draws
  // size="2147483648" as a list box, though the size property reads 0.
  function selectSizeOf(el) {
    const n = parseHtmlNonNegativeInteger(getAttr(el, 'size'));
    return n !== null && n <= 4294967295 ? n : null;
  }

  // A table cell's colspan or rowspan as HTML (forming a table) and
  // Chromium read them: colspan 1 where it is missing, not a non-negative
  // integer, or 0, and at most 1000; rowspan 1 where it is missing or not a
  // non-negative integer, 0 to span to the end of its row group, and at
  // most 65534. A larger value is clamped, not ignored.
  function tableCellSpanOf(el, attr) {
    const n = parseHtmlNonNegativeInteger(getAttr(el, attr));
    if (attr === 'rowspan') return n === null ? 1 : Math.min(n, 65534);
    return n === null || n === 0 ? 1 : Math.min(n, 1000);
  }

  function parseTabIndex(el) {
    const raw = getAttr(el, 'tabindex');
    const t = trim(raw);
    if (raw == null || t === '') return { has: false, value: null, valid: false };
    const n = parseHtmlInteger(raw);
    if (n === null) return { has: true, value: null, valid: false };
    return { has: true, value: n, valid: true };
  }

  function getPlatformFocusability(el) {
    // Per-run memoization (WeakMap<Element, Result>)
    try {
      if (__focusabilityCache && el && typeof el === 'object' && __focusabilityCache.has(el)) {
        __perfInc('focusability.hit');
        const c = __focusabilityCache.get(el);
        if (c && typeof c === 'object') {
          return {
            focusable: !!c.focusable,
            tabbable: !!c.tabbable,
            mechanism: c.mechanism || 'none',
            flags: Array.isArray(c.flags) ? c.flags.slice(0) : []
          };
        }
      }
    } catch {}

    __perfInc('focusability.miss');
    let result;

    if (!isElement(el)) {
      result = { focusable: false, tabbable: false, mechanism: 'none', flags: ['notElement'] };
    } else if (hasBlockingInert(el)) {
      result = { focusable: false, tabbable: false, mechanism: 'none', flags: ['inert'] };
    } else if (isModalInert(el)) {
      // Behind an open modal dialog: inert, as the browser makes it.
      result = { focusable: false, tabbable: false, mechanism: 'none', flags: ['modalInert'] };
    } else {
      const flags = [];
      const disabled = !!(dom.get(el, 'matches') && dom.matches(el, ':disabled'));
      if (disabled) {
        result = { focusable: false, tabbable: false, mechanism: 'disabled', flags: ['disabled'] };
      } else {
        const ti = parseTabIndex(el);
        if (ti.has) {
          if (!ti.valid)
            result = {
              focusable: false,
              tabbable: false,
              mechanism: 'tabindex',
              flags: ['tabindex-invalid']
            };
          else if (ti.value < 0)
            result = {
              focusable: true,
              tabbable: false,
              mechanism: 'tabindex',
              flags: ['tabindex-negative']
            };
          else
            result = {
              focusable: true,
              tabbable: true,
              mechanism: 'tabindex',
              flags: ['tabindex-nonnegative']
            };
        } else {
          // native focusability
          const native = isPlatformFocusable(el); // uses your existing boolean logic
          if (native) result = { focusable: true, tabbable: true, mechanism: 'native', flags };
          else result = { focusable: false, tabbable: false, mechanism: 'none', flags };
        }
      }
    }

    try {
      if (__focusabilityCache && el && typeof el === 'object') {
        __focusabilityCache.set(el, {
          focusable: !!result.focusable,
          tabbable: !!result.tabbable,
          mechanism: result.mechanism || 'none',
          flags: Array.isArray(result.flags) ? result.flags.slice(0) : []
        });
      }
    } catch {}

    return {
      focusable: !!result.focusable,
      tabbable: !!result.tabbable,
      mechanism: result.mechanism || 'none',
      flags: Array.isArray(result.flags) ? result.flags.slice(0) : []
    };
  }

  // --- attribute ---
  // ARIA element reflection: a script can give an element its references as
  // elements (el.ariaLabelledByElements = [label]). The content attribute
  // then reads "" and only the IDL attribute holds them; browsers name the
  // element from them. The getter already leaves out references the element
  // can't see (into a shadow root, or detached). Read only where the
  // attribute is present and gives no id, so references written as ids
  // resolve as before. Chromium also reflects the misspelled
  // aria-labeledby, which is no ARIA attribute and leaves aria-labelledby
  // absent: that is not read, so such an element is unnamed in every
  // environment, as in other browsers.
  const REFLECTED_REFS = {
    'aria-labelledby': 'ariaLabelledByElements',
    'aria-describedby': 'ariaDescribedByElements',
    'aria-controls': 'ariaControlsElements',
    'aria-owns': 'ariaOwnsElements',
    'aria-details': 'ariaDetailsElements',
    'aria-errormessage': 'ariaErrorMessageElements',
    'aria-flowto': 'ariaFlowToElements',
    'aria-activedescendant': 'ariaActiveDescendantElement'
  };

  // A style sheet's rules: its own, or, for one the page can't read (another
  // origin's), those of the text engineOptions.styleSheetTexts gives for its URL,
  // with the sheets it imports given there too, parsed apart from the page;
  // null when neither can be had. The sheet's own media list still applies
  // (sheet.media can be read).
  const __suppliedRulesByHref = new Map();
  // The supplied text for an absolute URL, or null.
  function suppliedTextFor(href) {
    const base = (document && dom.get(document, 'baseURI')) || href;
    const entry = suppliedStyleSheets.find((s) => {
      try {
        return s && typeof s.text === 'string' && new URL(s.href, base).href === href;
      } catch {
        return false;
      }
    });
    return entry ? entry.text : null;
  }
  // A supplied sheet's text with each @import replaced by the supplied text
  // of the sheet it imports, under its media condition: the text is parsed
  // apart from the page, where an @import is not followed (a constructed
  // sheet drops it). One whose text wasn't supplied is left out, as before.
  const IMPORT_RULE = /@import\s+(?:url\(\s*(['"]?)([^'")\s]+)\1\s*\)|(['"])([^'"]+)\3)([^;]*);/gi;
  function inlineImports(text, href, depth) {
    if (depth > 10 || !/@import/i.test(text)) return text;
    return text.replace(IMPORT_RULE, (all, q1, url1, q2, url2, rest) => {
      let target;
      try {
        target = new URL(url1 || url2, href).href;
      } catch {
        return '';
      }
      const imported = suppliedTextFor(target);
      if (imported == null) return '';
      const inner = inlineImports(imported, target, depth + 1);
      const media = String(rest || '')
        .replace(/\blayer(\([^)]*\))?/i, '')
        .replace(/\bsupports\([^)]*\)/i, '')
        .trim();
      return media ? `@media ${media} {\n${inner}\n}` : inner;
    });
  }

  // What a selector part requires of the element it matches, read from its
  // text without a selector engine: `key`, an id ('#x'), a class ('.x') or a
  // tag ('x') the element itself must have, and `above`, the ids, classes
  // and tags some ancestor of it must have (the compounds a descendant or
  // child combinator joins to it). Only what is certain is taken: nothing
  // inside parentheses or brackets, nothing past a sibling combinator, and
  // nothing at all from a part with an escape, a namespace or `&`. Names
  // are lower-cased, which can only widen the match (quirks mode compares
  // ids and classes so, HTML tags always). { key: null, above: [] } where
  // nothing is certain.
  const __IDENT_CHAR = /[A-Za-z0-9_\-\u00a0-\uffff]/;
  function __selectorNeeds(part) {
    const none = { key: null, above: [] };
    if (/[\\|&]/.test(part)) return none;
    // The compounds, rightmost last, with the combinator before each.
    const compounds = [];
    let cur = '';
    let comb = '';
    let depth = 0;
    let quote = '';
    const flush = (next) => {
      if (cur.trim()) compounds.push({ text: cur.trim(), comb });
      cur = '';
      comb = next;
    };
    for (let i = 0; i < part.length; i++) {
      const ch = part[i];
      if (quote) {
        if (ch === quote) quote = '';
        cur += ch;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
        cur += ch;
      } else if (ch === '(' || ch === '[') {
        depth++;
        cur += ch;
      } else if (ch === ')' || ch === ']') {
        depth = Math.max(0, depth - 1);
        cur += ch;
      } else if (depth === 0 && (ch === '>' || ch === '+' || ch === '~')) {
        flush(ch);
      } else if (depth === 0 && /\s/.test(ch)) {
        if (cur.trim()) flush(' ');
      } else cur += ch;
    }
    flush('');
    if (!compounds.length) return none;
    // The ids, classes and tag of a compound, outside parentheses and brackets.
    const namesOf = (text) => {
      const out = [];
      let d = 0;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === '(' || ch === '[') d++;
        else if (ch === ')' || ch === ']') d = Math.max(0, d - 1);
        else if (d === 0 && (ch === '#' || ch === '.' || (i === 0 && __IDENT_CHAR.test(ch)))) {
          // A ':' before it makes it a pseudo-class's name.
          let j = ch === '#' || ch === '.' ? i + 1 : i;
          const start = j;
          while (j < text.length && __IDENT_CHAR.test(text[j])) j++;
          if (j > start) {
            const name = text.slice(start, j).toLowerCase();
            out.push(ch === '#' ? '#' + name : ch === '.' ? '.' + name : name);
          }
          i = j - 1;
        } else if (d === 0 && ch === ':') {
          // Skip the pseudo-class's name, so `:hover` is no tag.
          let j = i + 1;
          while (j < text.length && (text[j] === ':' || __IDENT_CHAR.test(text[j]))) j++;
          i = j - 1;
        }
      }
      return out;
    };
    const own = namesOf(compounds[compounds.length - 1].text);
    const key = own.find((n) => n[0] === '#') || own.find((n) => n[0] === '.') || own[0] || null;
    const above = [];
    for (let k = compounds.length - 1; k > 0; k--) {
      const combinator = compounds[k].comb;
      if (combinator !== ' ' && combinator !== '>') break;
      for (const n of namesOf(compounds[k - 1].text)) above.push(n);
    }
    return { key, above };
  }

  // An index of selector parts (a list of complex selectors, each without a
  // comma) by what each needs of the element it matches (__selectorNeeds).
  // candidates(el) gives the indices, in order, of the parts that may match
  // el: those whose element name el has and whose ancestor names its
  // ancestors have, and every part with no such name or that doesn't parse,
  // since matching that one throws for any element. A rule matching each
  // element against many selectors matches only these, with the same
  // results, so a page's many style rules cost elements x the rules that
  // could apply. The parse test runs on the first element asked about.
  function selectorIndex(parts) {
    const list = Array.isArray(parts) ? parts.map((p) => String(p)) : [];
    let byKey = null;
    let needsOf = null;
    const build = (probe) => {
      byKey = new Map();
      needsOf = list.map((part, i) => {
        let valid = true;
        try {
          dom.matches(probe, part);
        } catch {
          valid = false;
        }
        const needs = valid ? __selectorNeeds(part) : { key: null, above: [] };
        const key = needs.key || '';
        if (!byKey.has(key)) byKey.set(key, []);
        byKey.get(key).push(i);
        return needs;
      });
    };
    const addNames = (node, names) => {
      const tag = String(dom.localName(node) || '').toLowerCase();
      if (tag) names.add(tag);
      const id = dom.getAttribute(node, 'id');
      if (id) names.add('#' + String(id).toLowerCase());
      for (const c of String(dom.getAttribute(node, 'class') || '').split(/\s+/)) {
        if (c) names.add('.' + c.toLowerCase());
      }
      return names;
    };
    function candidates(el) {
      if (!list.length) return [];
      if (!byKey) build(el);
      if (byKey.size === 1 && byKey.has('')) return byKey.get('').slice();
      const own = addNames(el, new Set());
      const lists = [];
      for (const name of [''].concat([...own])) {
        if (byKey.has(name)) lists.push(byKey.get(name));
      }
      // The names on el's ancestors, read the first time a part needs them.
      let above = null;
      const out = [];
      for (const ids of lists) {
        for (const i of ids) {
          const need = needsOf[i].above;
          if (need.length) {
            if (!above) {
              above = new Set();
              for (let p = dom.parentElement(el); p; p = dom.parentElement(p)) addNames(p, above);
            }
            if (!need.every((n) => above.has(n))) continue;
          }
          out.push(i);
        }
      }
      if (lists.length > 1) out.sort((a, b) => a - b);
      return out;
    }
    return { candidates };
  }

  // An @supports condition where there is no CSS.supports (jsdom): a
  // property and value test holds, as in the current browsers a page tests
  // for; selector() holds where the selector parses; not, and and or
  // combine them. A condition this can't read holds.
  function __supportsHolds(text) {
    const s = String(text || '').trim();
    if (!s) return true;
    // The top-level pieces joined by and/or.
    const pieces = [];
    const ops = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      else if (depth === 0 && /\s/.test(ch)) {
        const m = /^\s+(and|or)\s+/i.exec(s.slice(i));
        if (m) {
          pieces.push(s.slice(start, i));
          ops.push(m[1].toLowerCase());
          i += m[0].length - 1;
          start = i + 1;
        }
      }
    }
    pieces.push(s.slice(start));
    if (pieces.length > 1) {
      const values = pieces.map(__supportsHolds);
      return ops.every((o) => o === 'and')
        ? values.every(Boolean)
        : ops.every((o) => o === 'or')
          ? values.some(Boolean)
          : true;
    }
    const not = /^not\s*(\(.*\))$/is.exec(s);
    if (not) return !__supportsHolds(not[1]);
    const selector = /^selector\((.*)\)$/is.exec(s);
    if (selector) {
      try {
        dom.matches(dom.documentElement(document), selector[1]);
        return true;
      } catch {
        return false;
      }
    }
    if (s[0] === '(' && s[s.length - 1] === ')') {
      const inner = s.slice(1, -1).trim();
      // A nested condition, or a declaration, which holds.
      if (/^(\(|not\b|selector\()/i.test(inner)) return __supportsHolds(inner);
      return true;
    }
    return true;
  }
  // Whether a style sheet or an @import, @media or @supports rule applies to
  // the page as it is drawn now: its media list matches (window.matchMedia)
  // and its @supports condition holds (CSS.supports, or __supportsHolds
  // without it). A disabled sheet
  // applies to nothing, and an @starting-style block applies only to the
  // first frame of a transition, so neither does. Without matchMedia
  // (jsdom), only a media list that names nothing but media other than the
  // screen ("print", "speech") is known not to apply. Any other rule,
  // @container among them (it depends on the element), is taken to apply.
  const __OTHER_MEDIA = /^(print|speech|aural|braille|embossed|handheld|projection|tty|tv)$/;
  // Each media list's answer, kept for the scan: a style sheet repeats the
  // same few in many @media rules.
  const __mediaMatches = new Map();
  function cssConditionApplies(ruleOrSheet) {
    if (!ruleOrSheet) return true;
    const view = window || (document && dom.defaultView(document));
    try {
      // A plain style rule (type 1) has no condition of its own.
      if (ruleOrSheet.type === 1) return true;
      if (ruleOrSheet.disabled === true) return false;
      if (ruleOrSheet.constructor && ruleOrSheet.constructor.name === 'CSSStartingStyleRule')
        return false;
      const media = ruleOrSheet.media;
      const text = media ? String(media.mediaText || '').trim() : '';
      if (text) {
        if (view && typeof view.matchMedia === 'function') {
          let matches = __mediaMatches.get(text);
          if (matches === undefined) {
            matches = !!dom.get(view.matchMedia(text), 'matches');
            __mediaMatches.set(text, matches);
          }
          if (!matches) return false;
        } else {
          const queries = text.split(',').map((q) => q.trim().toLowerCase());
          if (queries.every((q) => __OTHER_MEDIA.test(q.replace(/^only\s+/, '').split(/\s/)[0])))
            return false;
        }
      }
      const isSupports =
        ruleOrSheet.type === 12 ||
        (ruleOrSheet.constructor && ruleOrSheet.constructor.name === 'CSSSupportsRule');
      const css = view && view.CSS;
      if (isSupports) {
        const condition = String(ruleOrSheet.conditionText || '').trim();
        if (css && typeof css.supports === 'function') {
          if (condition && !css.supports(condition)) return false;
        } else if (condition && !__supportsHolds(condition)) return false;
      }
    } catch {
      // unreadable: taken to apply
    }
    return true;
  }

  function cssRulesOf(sheet) {
    if (!sheet) return null;
    try {
      return sheet.cssRules || null;
    } catch {
      // another origin's: look for its text below
    }
    const href = sheet && typeof sheet.href === 'string' ? sheet.href : '';
    if (!href || !suppliedStyleSheets.length) return null;
    if (__suppliedRulesByHref.has(href)) return __suppliedRulesByHref.get(href);
    let rules = null;
    try {
      const supplied = suppliedTextFor(href);
      if (supplied != null) {
        const text = inlineImports(supplied, href, 0);
        const view = window || (document && dom.defaultView(document));
        if (view && typeof view.CSSStyleSheet === 'function') {
          // A constructed sheet parses the text without touching the page.
          const parsed = new view.CSSStyleSheet();
          parsed.replaceSync(text);
          rules = parsed.cssRules;
        } else if (document && dom.get(document, 'implementation')) {
          const doc = dom.get(document, 'implementation').createHTMLDocument('');
          const style = dom.createElement(doc, 'style');
          style.textContent = text;
          dom.appendChild(dom.head(doc), style);
          rules = style.sheet ? style.sheet.cssRules : null;
        }
      }
    } catch {
      rules = null;
    }
    __suppliedRulesByHref.set(href, rules);
    return rules;
  }

  // The elements in a list the DOM or a component gave (an array, a
  // FrozenArray, or any object with a length), read by index: such a list
  // need not be iterable.
  function __elementsIn(list) {
    const out = [];
    for (let i = 0; i < list.length; i++) if (isElement(list[i])) out.push(list[i]);
    return out;
  }

  function getReflectedRefs(el, attr) {
    if (!isElement(el) || !Object.prototype.hasOwnProperty.call(REFLECTED_REFS, attr)) return [];
    if (getAttr(el, attr) == null) return [];
    try {
      const list = dom.get(el, REFLECTED_REFS[attr]);
      // aria-activedescendant reflects as one element, the others as lists.
      if (isElement(list)) return [list];
      if (!list || typeof list.length !== 'number') return [];
      return __elementsIn(list);
    } catch {
      return [];
    }
  }

  // The elements an ID-reference attribute points at: those its ids name,
  // or, where it gives no id, those a script set as element references.
  function getRefElements(el, attr, _ctx) {
    if (!isElement(el)) return [];
    const ids = trim(getAttr(el, attr));
    if (ids) return resolveIdRefs(ids, _ctx, {}, el).refs;
    return getReflectedRefs(el, attr);
  }

  function getAttributeInfo(el, attr) {
    const flags = [];
    if (!isElement(el))
      return { present: false, value: '', mechanism: 'unsupported', flags: ['notElement'] };

    const attrValue = trim(getAttr(el, attr));
    if (!attrValue) return { present: false, value: '', mechanism: attr, flags: ['empty'] };

    return { present: true, value: attrValue, mechanism: attr, flags };
  }

  // ElementInternals: a custom element can give itself a name and states
  // with attachInternals() (internals.ariaLabel = 'Save'). Browsers expose
  // them as the element's default semantics, which its own aria-*
  // attributes override, and no page script can read them back. A component
  // that keeps its internals on a property can be read through it; for any
  // other defined custom element, whether it has them can't be told, unless
  // the page runs the internals hook (internalsHookScript), which records
  // every element's internals as attachInternals hands them out. Installed
  // before the page's scripts (early), it also tells an element that never
  // attached any.
  // { status: 'none' | 'readable' | 'unreadable', internals }, with
  // undefinedElement: true when no class is defined for the element yet.
  const INTERNALS_PROPERTIES = ['_internals', 'internals', 'internals_', '__internals'];
  const isInternals = (v) =>
    !!v && Object.prototype.toString.call(v) === '[object ElementInternals]';

  // One of the per-run shared caches (see __domSharedCache), a WeakMap made
  // on first use: it lives as long as the run's other caches, so a page that
  // changes between runs is read again.
  function __sharedWeakMap(key) {
    try {
      const m = __domSharedCache[key];
      return m instanceof WeakMap ? m : (__domSharedCache[key] = new WeakMap());
    } catch {
      return null;
    }
  }
  // A WeakMap of the rules' own, by name, shared by every rule of this run
  // and made again for the next: for work a rule and its variants would
  // each repeat on the same element. Named apart from the helpers' caches.
  function runMemo(name) {
    return __sharedWeakMap('rules:' + String(name));
  }

  // The internals hook's registry in a window, read and checked once per run.
  function __internalsHookOf(win) {
    const byWindow = __sharedWeakMap('internalsHookByWindow');
    if (byWindow && byWindow.has(win)) return byWindow.get(win);
    const hook = readInternalsHook(win);
    if (byWindow) byWindow.set(win, hook);
    return hook;
  }

  // The listener hook (listenerHookScript) records the event listeners a
  // page adds from script, which no page script can list. Its registry in
  // the scanned window, read and checked once per run; null without one.
  function __listenerHook() {
    const byWindow = __sharedWeakMap('listenerHookByWindow');
    if (!realmWindow) return null;
    if (byWindow && byWindow.has(realmWindow)) return byWindow.get(realmWindow);
    const hook = readListenerHook(realmWindow);
    if (byWindow) byWindow.set(realmWindow, hook);
    return hook;
  }

  // What the live-region hook (liveRegionHookScript) recorded in the scanned
  // window while the page ran: { early, announcements, findings,
  // dialogsOpened, dropped },
  // read once per run; null without a hook.
  function getLiveRegionRecord() {
    const byWindow = __sharedWeakMap('liveRegionHookByWindow');
    if (!realmWindow) return null;
    if (byWindow && byWindow.has(realmWindow)) return byWindow.get(realmWindow);
    const hook = readLiveRegionHook(realmWindow);
    if (byWindow) byWindow.set(realmWindow, hook);
    return hook;
  }

  // What the listener hook knows of a target's listeners of any of `types`
  // (an element, the document or the window): { hook, listens }. hook is
  // 'none' without a hook, else 'early' or 'late'; listens is whether the
  // hook saw such a listener, added with addEventListener or set as an
  // onclick-style property, and not removed. listens: false proves there
  // is none only for an early hook, which saw every listener. Inline
  // handler attributes are the markup's, read by the rules themselves.
  function getEventListenerInfo(target, types) {
    const hook = __listenerHook();
    if (!hook) return { hook: 'none', listens: false };
    let listens = false;
    for (let i = 0; i < types.length && !listens; i++) listens = hook.has(target, types[i]);
    return { hook: hook.early ? 'early' : 'late', listens };
  }

  // The elements in the scanned part of the page the listener hook saw a
  // listener of any of `types` on, in tree order, hidden ones included; []
  // without a hook. Worked out once per run and type list: one walk of the
  // scope, which a page without the hook never pays for.
  const __listenerWalks = new Map();
  function __getListenerWalk(types) {
    const key = __getSelectorOptsKey() + '|' + types.join(',');
    const cached = __listenerWalks.get(key);
    if (cached) return cached;
    const hook = __listenerHook();
    const entries = [];
    let order = null;
    if (hook) {
      const all = includeShadowDom ? queryAllDeep('*') : queryAll('*');
      for (const el of all) {
        for (let i = 0; i < types.length; i++) {
          if (hook.has(el, types[i])) {
            entries.push(el);
            break;
          }
        }
      }
      if (entries.length) {
        order = new Map();
        all.forEach((el, i) => order.set(el, i));
      }
    }
    const walk = { entries, order };
    __listenerWalks.set(key, walk);
    return walk;
  }
  function getListenerElements(types) {
    return __getListenerWalk(types).entries.slice();
  }

  // What getCustomElementInternals finds for an element, worked out once per
  // run: every rule that asks about its name, states or role reads the same
  // answer.
  // The constructor a window's registry defines for a custom element name, or
  // null: asked once per name and scan, by the internals lookup and by name
  // computation alike.
  function __customElementDefinition(win, name) {
    const registry = win && win.customElements;
    if (!registry || typeof registry.get !== 'function') return null;
    const byRegistry = __sharedWeakMap('definitionsByRegistry');
    let names = byRegistry ? byRegistry.get(registry) : null;
    if (names && names.has(name)) return names.get(name);
    const ctor = registry.get(name) || null;
    if (byRegistry) {
      if (!names) byRegistry.set(registry, (names = new Map()));
      names.set(name, ctor);
    }
    return ctor;
  }
  function getCustomElementInternals(el) {
    if (!isElement(el)) return { status: 'none', internals: null };
    let name;
    try {
      name = lower(dom.localName(el));
    } catch {
      return { status: 'none', internals: null };
    }
    if (name.indexOf('-') === -1) return { status: 'none', internals: null };
    const cache = __sharedWeakMap('internalsByElement');
    if (cache && cache.has(el)) return cache.get(el);
    const found = __lookUpCustomElementInternals(el, name);
    if (cache) cache.set(el, found);
    return found;
  }

  function __lookUpCustomElementInternals(el, name) {
    const none = { status: 'none', internals: null };
    try {
      const win = dom.defaultView(dom.ownerDocument(el));
      const ctor = __customElementDefinition(win, name);
      if (!ctor) return { ...none, undefinedElement: true };
      const disabled = ctor.disabledFeatures;
      if (disabled && typeof disabled.length === 'number') {
        for (let i = 0; i < disabled.length; i++) {
          if (String(disabled[i]) === 'internals') return none;
        }
      }
      // The hook's registry in the element's own realm, checked first.
      const hook = win ? __internalsHookOf(win) : null;
      if (hook) {
        let v;
        try {
          v = Reflect.apply(hook.get, hook.map, [el]);
        } catch {
          v = null;
        }
        if (isInternals(v)) return { status: 'readable', internals: v };
      }
      for (const prop of INTERNALS_PROPERTIES) {
        let v;
        try {
          v = el[prop];
        } catch {
          continue;
        }
        if (isInternals(v)) return { status: 'readable', internals: v };
      }
      // An early hook saw every attachInternals call in this realm.
      if (hook && hook.early) return none;
      return { status: 'unreadable', internals: null };
    } catch {
      return none;
    }
  }

  // The name an element's internals give it, where its own aria-label and
  // aria-labelledby leave the default in place:
  // { status: 'none' | 'named' | 'unnamed' | 'unknown', value }.
  function getInternalsNameInfo(el, _ctx, opts) {
    const none = { status: 'none', value: '' };
    if (!isElement(el)) return none;
    if (getAttr(el, 'aria-label') != null || getAttr(el, 'aria-labelledby') != null) return none;
    const ei = getCustomElementInternals(el);
    if (ei.status === 'none') return none;
    if (ei.status === 'unreadable') return { status: 'unknown', value: '' };
    try {
      const refs = ei.internals.ariaLabelledByElements;
      if (refs && typeof refs.length === 'number' && refs.length) {
        const t = getTextFromRefs({ refs: __elementsIn(refs), missing: [], flags: [] }, _ctx, opts);
        if (t.text) return { status: 'named', value: t.text };
      }
      const label = trim(ei.internals.ariaLabel);
      if (label) return { status: 'named', value: label };
    } catch {
      return { status: 'unknown', value: '' };
    }
    return { status: 'unnamed', value: '' };
  }

  // A state or property an element's internals set, where its own attribute
  // doesn't: { status: 'none' | 'set' | 'unset' | 'unknown', value }.
  // attr is the attribute's name, 'aria-checked'.
  function getInternalsStateInfo(el, attr) {
    const none = { status: 'none', value: null };
    if (!isElement(el) || typeof attr !== 'string' || attr.indexOf('aria-') !== 0) return none;
    if (getAttr(el, attr) != null) return none;
    const ei = getCustomElementInternals(el);
    if (ei.status === 'none') return none;
    if (ei.status === 'unreadable') return { status: 'unknown', value: null };
    const prop =
      'aria' +
      attr
        .slice(5)
        .split('')
        .map((c, i) => (i === 0 ? c.toUpperCase() : c))
        .join('');
    const IDL = {
      Valuenow: 'ValueNow',
      Valuemin: 'ValueMin',
      Valuemax: 'ValueMax',
      Valuetext: 'ValueText'
    };
    const tail = prop.slice(4);
    const name = 'aria' + (IDL[tail] || tail);
    try {
      const v = ei.internals[name];
      if (v != null && trim(v) !== '') return { status: 'set', value: String(v) };
    } catch {
      return { status: 'unknown', value: null };
    }
    return { status: 'unset', value: null };
  }

  // Why a control that takes its name from its content has none, where its
  // content has text: the first text with a letter or a digit inside el that
  // is hidden from assistive technology, and what hides it. A name rule's
  // fail says so, since "give the button visible text" reads as wrong to
  // someone who sees the text on screen, or finds it in the markup.
  // { text, reason, element }: text trimmed to 40 characters; reason one of
  // 'displayNone', 'visibilityHidden', 'ariaHidden', 'hiddenAttribute'; element
  // the tag of the element that hides it. null when no such text is found
  // (the control has no text at all, or it is in a shadow root).
  const HIDDEN_TEXT_NODES = 500;
  const HIDDEN_TEXT_RE = /[\p{L}\p{N}]/u;
  function hiddenNameText(el) {
    try {
      if (!isElement(el)) return null;
      // What hides n from assistive technology, for an element inside el.
      const hides = (n) => {
        if (lower(dom.getAttribute(n, 'aria-hidden')) === 'true') return 'ariaHidden';
        const cs = computedStyle(n) || {};
        if (String(cs.display || '') !== 'none') return null;
        // The hidden attribute hides only while author CSS leaves it so.
        return dom.hasAttribute(n, 'hidden') ? 'hiddenAttribute' : 'displayNone';
      };
      const stack = [];
      for (let c = dom.lastChild(el); c; c = dom.previousSibling(c)) stack.push([c, null]);
      let seen = 0;
      while (stack.length && seen < HIDDEN_TEXT_NODES) {
        const [n, hidden] = stack.pop();
        seen += 1;
        const type = dom.nodeType(n);
        if (type === 3) {
          const text = String(dom.nodeValue(n) || '');
          if (!HIDDEN_TEXT_RE.test(text)) continue;
          let found = hidden;
          if (!found) {
            // Visibility is inherited, and a child can set it back: it is
            // read on the element the text is in.
            const holder = dom.parentElement(n);
            const v = String((computedStyle(holder) || {}).visibility || '');
            if (holder && holder !== el && (v === 'hidden' || v === 'collapse')) {
              found = { reason: 'visibilityHidden', element: holder };
            }
          }
          if (!found) continue;
          const all = trim(String(dom.textContent(found.element) || '').replace(/\s+/g, ' '));
          return {
            text: all.length > 40 ? `${all.slice(0, 39)}…` : all,
            reason: found.reason,
            element: lower(dom.tagName(found.element) || '')
          };
        }
        if (type !== 1) continue;
        const why = hidden ? null : hides(n);
        const under = hidden || (why ? { reason: why, element: n } : null);
        for (let c = dom.lastChild(n); c; c = dom.previousSibling(c)) stack.push([c, under]);
      }
    } catch {
      return null;
    }
    return null;
  }

  // The hint of a name rule's fail when hiddenNameText found the content's
  // text hidden: the fields for helpers.reportOccurrence's hint and i18n.
  function hiddenNameTextHint(found) {
    const { text, reason, element } = found;
    const how = {
      displayNone: 'with display: none, which hides it from screen readers as well as from view',
      visibilityHidden:
        'with visibility: hidden, which hides it from screen readers as well as from view',
      ariaHidden: 'with aria-hidden="true", which hides it from screen readers',
      hiddenAttribute:
        'with the hidden attribute, which hides it from screen readers as well as from view'
    }[reason];
    const fix =
      reason === 'ariaHidden'
        ? 'Remove aria-hidden from it, or name the element with aria-label.'
        : 'Let screen readers read it (a visually-hidden class keeps it off screen but read), or name the element with aria-label.';
    return {
      hint: `Its text "${text}" is in a <${element}> ${how}, so it gives no name. ${fix}`,
      hintKey: `nameHiddenText_hint_${reason}`,
      // Not `element`, which a rule's own params give as the control's tag.
      params: { text, hiddenElement: element }
    };
  }
  // A short tag for an element in a message: <div id="app">, else
  // <div class="drawer"> with its first class, else <div>; with
  // { role: true }, its role attribute first: <div role="banner" id="ad">;
  // with { text: true }, followed by its text, shortened: <button> "Save"
  // (helpers.describeElement).
  function describeElement(el, opts) {
    try {
      if (!isElement(el)) return '';
      const tag = lower(dom.tagName(el) || '');
      const id = trim(dom.getAttribute(el, 'id') || '');
      const cls = trim(dom.getAttribute(el, 'class') || '').split(/\s+/)[0];
      const role = opts && opts.role ? trim(dom.getAttribute(el, 'role') || '') : '';
      const head = role ? `${tag} role="${role}"` : tag;
      let out = `<${head}>`;
      if (id) out = `<${head} id="${id}">`;
      else if (cls) out = `<${head} class="${cls}">`;
      if (opts && opts.text) {
        const text = shortText(el);
        if (text) out += ` "${text}"`;
      }
      return out;
    } catch {
      return '';
    }
  }
  // Why an element that should have a name has none, where the page shows a
  // cause a reader would not see from the element alone: the hint and its
  // i18n fields for a name rule's fail, with details.nameCause, or null.
  // Tried in turn: an aria-labelledby whose ids are all missing, whose
  // elements all have no text, whose elements' text is hidden from assistive
  // technology, or that mixes missing ids with such elements; a <label> on an element it can't label (a
  // custom widget); for a form field, a <label> hidden from assistive
  // technology, and a nearby <label> that misses the field (a for typo, a
  // duplicate id, a for at a non-field, a label around an earlier field, a
  // label beside it with no for); then, for an element named from its
  // content (opts.content), text in it that is hidden, and content that is
  // only images or icons that give no name; then an aria-label with no
  // text; last, an attribute that reads like a name but gives none
  // (aria-placeholder, aria-describedby, an aria-label on the generic
  // parent). opts.skip lists causes a rule words itself.
  const LEVENSHTEIN_MAX = 2;
  // How many edits apart two ids are, ignoring case, or Infinity past
  // LEVENSHTEIN_MAX.
  function idDistance(a, b) {
    a = lower(a);
    b = lower(b);
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > LEVENSHTEIN_MAX) return Infinity;
    let prev = [];
    for (let j = 0; j <= b.length; j++) prev.push(j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(
          prev[j] + 1,
          cur[j - 1] + 1,
          prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
        );
      }
      prev = cur;
    }
    return prev[b.length] <= LEVENSHTEIN_MAX ? prev[b.length] : Infinity;
  }
  function shortText(n) {
    const all = trim(String(dom.textContent(n) || '').replace(/\s+/g, ' '));
    return all.length > 40 ? `${all.slice(0, 39)}…` : all;
  }
  // What hides el (or an ancestor) from assistive technology, or null:
  // { hiddenBy, element }, hiddenBy one of 'aria-hidden="true"', 'hidden',
  // 'display: none', 'visibility: hidden' or 'visibility: collapse' (the last
  // two read on el itself, as a child can set visibility back), element the
  // one that carries it. Rules name it in a message (helpers.hiddenCause).
  function hiddenBy(el) {
    for (let n = el, i = 0; n && isElement(n) && i < 200; n = dom.parentElement(n), i++) {
      if (lower(dom.getAttribute(n, 'aria-hidden')) === 'true') {
        return { hiddenBy: 'aria-hidden="true"', element: n };
      }
      const cs = computedStyle(n) || {};
      if (String(cs.display || '') === 'none') {
        return {
          hiddenBy: dom.hasAttribute(n, 'hidden') ? 'hidden=""' : 'display: none',
          element: n
        };
      }
      if (n === el && /^(hidden|collapse)$/.test(String(cs.visibility || ''))) {
        return { hiddenBy: `visibility: ${cs.visibility}`, element: n };
      }
    }
    return null;
  }
  // The <label for> elements of a root (a document or shadow root), read
  // once per run: nameCause asks for them for every element a name rule
  // fails, and reading the whole tree each time made a page with many
  // unnamed fields cost the square of their number. `all` is in tree order,
  // `pos` gives each label's place in it, `byFor` and `byForTrim` list them
  // by their for attribute as written and trimmed, and `byParent` by their
  // parent element. What depends on ids (labels whose for reaches nothing,
  // or reaches an element that isn't a form field) is filled in on first
  // use, with the caller's id lookup, which is the same for every element
  // of the root.
  function labelForIndex(r) {
    const cache = __sharedWeakMap('labelForIndexByRoot');
    const cached = cache && cache.get(r);
    if (cached) return cached;
    let all;
    try {
      all = [...dom.querySelectorAll(r, 'label[for]')];
    } catch {
      all = [];
    }
    const pos = new Map();
    const byFor = new Map();
    const byForTrim = new Map();
    const byParent = new Map();
    const push = (map, key, l) => {
      const list = map.get(key);
      if (list) list.push(l);
      else map.set(key, [l]);
    };
    all.forEach((l, i) => {
      pos.set(l, i);
      const f = dom.getAttribute(l, 'for') || '';
      push(byFor, f, l);
      push(byForTrim, trim(f), l);
      const up = dom.parentElement(l);
      if (up) push(byParent, up, l);
    });
    const index = { all, pos, byFor, byForTrim, byParent, ids: null };
    if (cache) cache.set(r, index);
    return index;
  }
  // The id-dependent part of a labelForIndex: `orphans`, the labels whose
  // trimmed for names no element, also by parent element (`orphansByParent`),
  // with deletion indexes over their lower cased for values (closeTo), and
  // `byTarget`, the labels whose for reaches an element, by that element.
  const CLOSE_IDS_INDEX_MAX = 48;
  // How many labels in a field's parent nameCause compares with its id one
  // by one before it looks them up in the deletion index instead.
  const BESIDE_DIRECT_MAX = 32;
  // A string and what it gives with up to max (1 or 2) characters deleted.
  function deletionsWithin(s, max) {
    const out = new Set([s]);
    for (let i = 0; i < s.length; i++) {
      const d1 = s.slice(0, i) + s.slice(i + 1);
      out.add(d1);
      if (max < 2) continue;
      for (let j = i; j < d1.length; j++) out.add(d1.slice(0, j) + d1.slice(j + 1));
    }
    return out;
  }
  function labelForIds(index, byId) {
    if (index.ids) return index.ids;
    const orphans = [];
    const orphansByParent = new Map();
    const byTarget = new Map();
    const push = (map, key, l) => {
      const list = map.get(key);
      if (list) list.push(l);
      else map.set(key, [l]);
    };
    for (const l of index.all) {
      const forId = trim(dom.getAttribute(l, 'for') || '');
      if (!forId) continue;
      const target = byId(forId);
      if (!target) {
        orphans.push(l);
        const up = dom.parentElement(l);
        if (up) push(orphansByParent, up, l);
      } else push(byTarget, target, l);
    }
    // Two strings at most max edits apart (1 or 2) share a string each gives
    // by deleting at most max of its characters, so looking up an id's
    // deletions finds every for value within max edits of it (and some a
    // little further, which idDistance then measures). A long value (rare)
    // is kept apart and compared directly.
    const indexes = {};
    let long = null;
    const closeTo = (id, max) => {
      let deletionIndex = indexes[max];
      if (!deletionIndex) {
        deletionIndex = indexes[max] = new Map();
        long = [];
        for (const l of orphans) {
          const f = lower(trim(dom.getAttribute(l, 'for') || ''));
          if (f.length > CLOSE_IDS_INDEX_MAX) {
            long.push(l);
            continue;
          }
          for (const d of deletionsWithin(f, max)) push(deletionIndex, d, l);
        }
      }
      const found = new Set(long);
      const key = lower(id);
      if (key.length <= CLOSE_IDS_INDEX_MAX + LEVENSHTEIN_MAX) {
        for (const d of deletionsWithin(key, max)) {
          for (const l of deletionIndex.get(d) || []) found.add(l);
        }
      } else {
        for (const l of orphans) found.add(l);
      }
      return found;
    };
    index.ids = { orphans, orphansByParent, byTarget, closeTo };
    return index.ids;
  }
  function labelsOf(el) {
    const out = [];
    try {
      const doc = dom.ownerDocument(el);
      const id = dom.getAttribute(el, 'id');
      if (id && doc) {
        for (const l of labelForIndex(doc).byFor.get(id) || []) out.push(l);
      }
      const wrap = dom.closest(el, 'label');
      if (wrap && !dom.getAttribute(wrap, 'for') && !out.includes(wrap)) out.push(wrap);
    } catch {
      /* none */
    }
    return out;
  }
  const LABELABLE = /^(input|select|textarea|meter|output|progress|button)$/;
  function nameCause(el, opts) {
    const o = opts || {};
    // Causes a rule words itself (opts.skip: cause names) are left to it.
    const skip = (cause) => Array.isArray(o.skip) && o.skip.includes(cause);
    try {
      if (!isElement(el)) return null;
      const doc = dom.ownerDocument(el);
      const root = dom.getRootNode(el) || doc;
      const byId = (id) => {
        try {
          return (
            (root && dom.get(root, 'getElementById') && dom.getElementById(root, id)) ||
            (doc && dom.getElementById(doc, id)) ||
            null
          );
        } catch {
          return null;
        }
      };
      const tagOf = (n) => lower(dom.tagName(n) || '');
      const attr = (n, name) => trim(dom.getAttribute(n, name) || '');
      // A label's text, leaving out el's and a field's own text (a widget or
      // a <select> it wraps), trimmed to 40 characters.
      const labelText = (l) => {
        let all = '';
        const stack = [l];
        for (let seen = 0; stack.length && seen < 500; seen++) {
          const n = stack.pop();
          if (dom.nodeType(n) === 3) all += String(dom.nodeValue(n) || '');
          if (
            dom.nodeType(n) !== 1 ||
            (n !== l && (n === el || /^(select|textarea)$/.test(tagOf(n))))
          ) {
            continue;
          }
          for (let c = dom.lastChild(n); c; c = dom.previousSibling(c)) stack.push(c);
        }
        all = trim(all.replace(/\s+/g, ' '));
        return all.length > 40 ? `${all.slice(0, 39)}…` : all;
      };
      // The root's <label for> elements, read once per run (labelForIndex).
      const labelIndex = () => labelForIndex(root || doc);
      // Labels in tree order, from a set of them.
      const inOrder = (set) => {
        const pos = labelIndex().pos;
        return [...set].filter((l) => pos.has(l)).sort((a, b) => pos.get(a) - pos.get(b));
      };
      // The ids a detail lists: the first ten, each cut to 60 characters, as
      // the hint quotes them; a 200 KB id was copied whole into the details.
      const shownIds = (list) => list.slice(0, 10).map((id) => quoteText(id, 60));
      const labelledby = attr(el, 'aria-labelledby');
      if (labelledby) {
        const ids = labelledby.split(/\s+/);
        const targets = ids.map(byId);
        if (targets.every((t) => !t)) {
          const list = shortList(ids.map((id) => `"${quoteText(id, 60)}"`));
          return {
            hint: `Its aria-labelledby points to ${list}, which no element on the page has, so it gives no name. Point it at the id of the element whose text names it, or name it with aria-label.`,
            hintKey: 'nameCause_hint_labelledbyMissing',
            params: { ids: list },
            detail: { cause: 'labelledbyMissing', ids: shownIds(ids) }
          };
        }
        // Every target is there, and none has text or a name of its own.
        const gives = (t) =>
          HIDDEN_TEXT_RE.test(String(dom.textContent(t) || '')) ||
          attr(t, 'aria-label') ||
          attr(t, 'alt') ||
          attr(t, 'title') ||
          attr(t, 'value') ||
          dom.querySelector(t, 'img, svg, input, select, textarea, [aria-label], [title]');
        const tagWithId = (t) => `<${tagOf(t)} id="${attr(t, 'id')}">`;
        if (targets.every((t) => t && t !== el && !gives(t))) {
          const list = shortList(targets.map(tagWithId));
          return {
            hint: `Its aria-labelledby points only to elements with no text (${list}), so it gives no name. Put the text in the element it points to, or name it with aria-label.`,
            hintKey: 'nameCause_hint_labelledbyEmpty',
            params: { targets: list },
            detail: { cause: 'labelledbyEmpty', ids: shownIds(ids) }
          };
        }
        // The element names nothing, so a target with text has it hidden
        // from assistive technology inside it (the target itself may be
        // hidden: its text still counts).
        const hiddenIn = targets.map((t) => (t && t !== el && gives(t) ? hiddenNameText(t) : null));
        const silent = targets.every((t, i) => !t || t === el || !gives(t) || hiddenIn[i]);
        if (silent) {
          const missing = ids.filter((_, i) => !targets[i]);
          const found = targets.filter((t) => t && t !== el);
          const k = hiddenIn.findIndex(Boolean);
          if (!missing.length && k >= 0 && !skip('labelledbyHiddenText')) {
            const { text, reason, element: hiddenElement } = hiddenIn[k];
            const hiddenBy = {
              displayNone: 'display: none',
              visibilityHidden: 'visibility: hidden',
              ariaHidden: 'aria-hidden="true"',
              hiddenAttribute: 'the hidden attribute'
            }[reason];
            const target = tagWithId(targets[k]);
            return {
              hint: `Its aria-labelledby points to ${target}, whose text "${text}" is in a <${hiddenElement}> hidden from screen readers by ${hiddenBy}, so it gives no name. Let screen readers read that text, or name it with aria-label.`,
              hintKey: 'nameCause_hint_labelledbyHiddenText',
              params: { target, text, hiddenElement, hiddenBy },
              detail: {
                cause: 'labelledbyHiddenText',
                ids: shownIds(ids),
                text,
                hiddenBy: reason
              }
            };
          }
          if (missing.length && found.length) {
            const missingIds = shortList(missing.map((id) => `"${quoteText(id, 60)}"`));
            const list = shortList(found.map(tagWithId));
            return {
              hint: `Its aria-labelledby gives no name: no element on the page has ${missingIds}, and what it does point to (${list}) has no text screen readers read. Point it at elements with text, or name it with aria-label.`,
              hintKey: 'nameCause_hint_labelledbyMixed',
              params: { ids: missingIds, targets: list },
              detail: {
                cause: 'labelledbyMixed',
                ids: shownIds(ids),
                missing: shownIds(missing)
              }
            };
          }
        }
      }
      const tag = tagOf(el);
      const id = attr(el, 'id');
      // The first form field a <label> with no for would label: its control.
      const firstField = (l) => {
        for (const n of dom.querySelectorAll(
          l,
          'input, select, textarea, meter, output, progress, button'
        )) {
          if (!(tagOf(n) === 'input' && lower(dom.getAttribute(n, 'type')) === 'hidden')) return n;
        }
        return null;
      };
      if (!LABELABLE.test(tag)) {
        // A <label> names only a native form field: one pointed at (or
        // wrapped around) a custom widget names nothing.
        let label = null;
        if (id && byId(id) === el) {
          label = (labelIndex().byFor.get(id) || [])[0] || null;
        }
        if (!label) {
          const wrap = dom.closest(el, 'label');
          if (wrap && !dom.getAttribute(wrap, 'for')) label = wrap;
        }
        const text = label ? labelText(label) : '';
        if (label && HIDDEN_TEXT_RE.test(text)) {
          const forId = dom.getAttribute(label, 'for');
          const labelTag = forId ? `<label for="${forId}">` : '<label>';
          const role = attr(el, 'role').split(/[\t\n\f\r ]+/)[0];
          const control = role ? `${tag} role="${role}"` : tag;
          const labelId = attr(label, 'id');
          const base = `The ${labelTag} "${text}" names nothing here: a <label> only names native form fields (input, select, textarea…), not a <${control}>.`;
          const detail = { cause: 'labelNotLabelable', text, labelId: labelId || null };
          return labelId
            ? {
                hint: `${base} Add aria-labelledby="${labelId}" to this element.`,
                hintKey: 'nameCause_hint_labelNotLabelable',
                params: { labelTag, text, control, labelId },
                detail
              }
            : {
                hint: `${base} Give the label an id and point this element's aria-labelledby at it.`,
                hintKey: 'nameCause_hint_labelNotLabelableNoId',
                params: { labelTag, text, control },
                detail
              };
        }
      }
      if (LABELABLE.test(tag)) {
        // The labels that do label el: for reaches it, or it is the first
        // field of a label it sits in.
        const labels = labelsOf(el).filter((l) =>
          dom.getAttribute(l, 'for')
            ? byId(dom.getAttribute(l, 'for')) === el
            : firstField(l) === el
        );
        for (const label of labels) {
          const text = shortText(label);
          if (!HIDDEN_TEXT_RE.test(text)) continue;
          const hid = hiddenBy(label);
          if (!hid) continue;
          const hiddenElement = lower(dom.tagName(hid.element) || '');
          return {
            hint: `Its label "${text}" is hidden from screen readers by ${hid.hiddenBy} on a <${hiddenElement}>, so it gives no name. Let screen readers read it (a visually-hidden class keeps it off screen but read), or name the field with aria-label.`,
            hintKey: 'nameCause_hint_labelHidden',
            params: { text, hiddenBy: hid.hiddenBy, hiddenElement },
            detail: { cause: 'labelHidden', text, hiddenBy: hid.hiddenBy, element: hiddenElement }
          };
        }
        if (!labels.length && doc) {
          // A <label for> that labels nothing, beside the field or with an
          // id one or two letters from the field's.
          const near = new Set([dom.previousElementSibling(el), dom.nextElementSibling(el)]);
          const parent = dom.parentElement(el);
          if (parent) near.add(dom.previousElementSibling(parent));
          // The label most likely meant for the field, in this order: one
          // next to it, which a reader takes for its label; another in its
          // parent whose for is close to its id, then any other there; then
          // one elsewhere whose for is close to its id. Among several, the
          // fewest edits from its id, then the first in the page. Each tier
          // is looked up rather than every label tried, so a form of many
          // fields costs in proportion to its size.
          const ids = labelForIds(labelIndex(), byId);
          const pos = labelIndex().pos;
          const usable = (l) => {
            const forId = attr(l, 'for');
            if (!forId || byId(forId)) return null;
            const text = shortText(l);
            return HIDDEN_TEXT_RE.test(text) ? { forId, text } : null;
          };
          // The usable label of a set fewest edits from the id, the first in
          // the page on a tie, or null.
          const closest = (set, keep) => {
            let best = null;
            for (const l of set) {
              if (!pos.has(l) || !keep(l)) continue;
              const distance = idDistance(attr(l, 'for'), id);
              if (distance > LEVENSHTEIN_MAX) continue;
              if (
                best &&
                (best.distance < distance ||
                  (best.distance === distance && pos.get(best.l) < pos.get(l)))
              ) {
                continue;
              }
              const found = usable(l);
              if (found) best = { l, distance, ...found };
            }
            return best;
          };
          // Every label one edit from the id shares a key of the one-edit
          // index with it, so a find there at one edit or less is the
          // closest; past that, the two-edit index has the rest.
          const closestOf = (keep) => {
            if (!id) return null;
            const one = closest(ids.closeTo(id, 1), keep);
            if (one && one.distance <= 1) return one;
            return closest(ids.closeTo(id, 2), keep) || one;
          };
          // A label next to the field (a sibling, or just before its
          // parent), the reader's first guess at its label: the usable one
          // fewest edits from its id, any distance, then the first.
          const nextTo = () => {
            let best = null;
            for (const l of near) {
              if (!l || !pos.has(l)) continue;
              const distance = id ? idDistance(attr(l, 'for'), id) : Infinity;
              if (
                best &&
                (best.distance < distance ||
                  (best.distance === distance && pos.get(best.l) < pos.get(l)))
              ) {
                continue;
              }
              const found = usable(l);
              if (found) best = { l, distance, ...found };
            }
            return best;
          };
          // Another in its parent: the closest to its id. The labels of a
          // parent are compared one by one, but for a large flat form, where
          // they are looked up in the index instead.
          const inParent = (parent && ids.orphansByParent.get(parent)) || [];
          const parentClose = () => {
            if (!id) return null;
            if (inParent.length > BESIDE_DIRECT_MAX) {
              return closestOf((l) => dom.parentElement(l) === parent);
            }
            return closest(inParent, () => true);
          };
          // Else the first usable in its parent.
          const parentFirst = () => {
            for (const l of inParent) {
              const found = usable(l);
              if (found) return { l, ...found };
            }
            return null;
          };
          const best = nextTo() || parentClose() || parentFirst() || closestOf(() => true);
          if (best) {
            const { forId, text } = best;
            return id
              ? {
                  hint: `The <label for="${forId}"> "${text}" points to an id no element has, so it labels nothing; this field's id is "${id}". Make the two match.`,
                  hintKey: 'nameCause_hint_labelForMissing',
                  params: { forId, text, id },
                  detail: { cause: 'labelForMissing', for: forId, text, id }
                }
              : {
                  hint: `The <label for="${forId}"> "${text}" points to an id no element has, so it labels nothing, and this field has no id. Give the field the id "${forId}".`,
                  hintKey: 'nameCause_hint_labelForMissingNoId',
                  params: { forId, text },
                  detail: { cause: 'labelForMissing', for: forId, text, id: null }
                };
          }
          // A <label for> with this field's id that reaches an earlier
          // element with the same id.
          const first = id ? byId(id) : null;
          if (first && first !== el) {
            for (const l of labelIndex().byForTrim.get(id) || []) {
              if (attr(l, 'for') !== id) continue;
              const text = shortText(l);
              if (!HIDDEN_TEXT_RE.test(text)) continue;
              const firstTag = tagOf(first);
              return {
                hint: `The <label for="${id}"> "${text}" reaches the first element with id "${id}", a <${firstTag}>, not this field, which has the same id. Give each element its own id.`,
                hintKey: 'nameCause_hint_labelForDuplicateId',
                params: { forId: id, text, firstTag },
                detail: { cause: 'labelForDuplicateId', for: id, text, first: firstTag }
              };
            }
          }
          // A <label for> beside the field, or around it, that points at an
          // element that is not a form field.
          // Only these can pass the test below: a label beside the field,
          // and one whose for reaches the field's ancestor.
          const aimed = new Set();
          for (const n of near) if (n) aimed.add(n);
          for (
            let n = dom.parentElement(el), i = 0;
            n && i < 10000;
            n = dom.parentElement(n), i++
          ) {
            for (const l of ids.byTarget.get(n) || []) aimed.add(l);
          }
          for (const l of inOrder(aimed)) {
            const forId = attr(l, 'for');
            const target = forId ? byId(forId) : null;
            if (!target || target === el || LABELABLE.test(tagOf(target))) continue;
            if (!near.has(l) && !dom.contains(target, el)) continue;
            const text = shortText(l);
            if (!HIDDEN_TEXT_RE.test(text)) continue;
            const targetTag = tagOf(target);
            const detail = { cause: 'labelForNotField', for: forId, text, target: targetTag };
            return id
              ? {
                  hint: `The <label for="${forId}"> "${text}" points at a <${targetTag}>, not at a form field, so it labels nothing. Point for at this field's id, "${id}".`,
                  hintKey: 'nameCause_hint_labelForNotField',
                  params: { forId, text, targetTag, id },
                  detail
                }
              : {
                  hint: `The <label for="${forId}"> "${text}" points at a <${targetTag}>, not at a form field, so it labels nothing. Give this field an id and point for at it.`,
                  hintKey: 'nameCause_hint_labelForNotFieldNoId',
                  params: { forId, text, targetTag },
                  detail
                };
          }
          // A label around the field that names an earlier field in it.
          const wrap = dom.closest(el, 'label');
          const wrapFirst = wrap && !dom.getAttribute(wrap, 'for') ? firstField(wrap) : null;
          if (wrapFirst && wrapFirst !== el) {
            const text = labelText(wrap);
            if (HIDDEN_TEXT_RE.test(text)) {
              const firstTag = tagOf(wrapFirst);
              return {
                hint: `It sits inside the <label> "${text}", but a label names only the first field in it, which is another <${firstTag}>. Give this field its own <label> or aria-label.`,
                hintKey: 'nameCause_hint_labelWrapsOther',
                params: { text, firstTag },
                detail: { cause: 'labelWrapsOther', text, first: firstTag }
              };
            }
          }
          // A <label> beside the field with no for, that wraps no field.
          for (const l of [dom.previousElementSibling(el), dom.nextElementSibling(el)]) {
            if (!l || tagOf(l) !== 'label' || dom.hasAttribute(l, 'for') || firstField(l)) continue;
            const text = shortText(l);
            if (!HIDDEN_TEXT_RE.test(text)) continue;
            const base = `The <label> "${text}" beside it is not tied to it: the label has no for attribute and does not wrap the field.`;
            const detail = { cause: 'labelNotTied', text, id: id || null };
            return id
              ? {
                  hint: `${base} Add for="${id}" to the label, or put the field inside the label.`,
                  hintKey: 'nameCause_hint_labelNotTied',
                  params: { text, id },
                  detail
                }
              : {
                  hint: `${base} Give the field an id and add a for attribute with that id to the label, or put the field inside the label.`,
                  hintKey: 'nameCause_hint_labelNotTiedNoId',
                  params: { text },
                  detail
                };
          }
        }
      }
      // An aria-label with no text in it: it is ignored.
      const blankLabel = () => {
        const ariaLabel = dom.getAttribute(el, 'aria-label');
        if (ariaLabel === null || trim(ariaLabel) || labelledby) return null;
        return ariaLabel
          ? {
              hint: 'Its aria-label is only white space, so it gives no name. Put the name in it.',
              hintKey: 'nameCause_hint_ariaLabelBlank',
              params: {},
              detail: { cause: 'ariaLabelBlank' }
            }
          : {
              hint: 'Its aria-label is empty, so it gives no name. Put the name in it.',
              hintKey: 'nameCause_hint_ariaLabelEmpty',
              params: {},
              detail: { cause: 'ariaLabelEmpty' }
            };
      };
      // An attribute that reads like a name but gives none: aria-placeholder,
      // aria-describedby, or an aria-label on the generic parent.
      const notAName = () => {
        const placeholder = attr(el, 'aria-placeholder');
        if (placeholder && !skip('ariaPlaceholder')) {
          const text = placeholder.length > 40 ? `${placeholder.slice(0, 39)}…` : placeholder;
          return {
            hint: `Its aria-placeholder "${text}" is a hint shown while it is empty, not a name. Name it with aria-label or aria-labelledby.`,
            hintKey: 'nameCause_hint_ariaPlaceholder',
            params: { text },
            detail: { cause: 'ariaPlaceholder', text }
          };
        }
        const described = attr(el, 'aria-describedby')
          .split(/\s+/)
          .filter(Boolean)
          .map(byId)
          .filter((t) => t && t !== el && HIDDEN_TEXT_RE.test(String(dom.textContent(t) || '')));
        if (described.length && !skip('describedbyNotName')) {
          const targets = shortList(described, (t) => describeElement(t, { text: true }));
          return {
            hint: `Its aria-describedby points to ${targets}, which gives a description, not a name. Point aria-labelledby at it instead, or name it with aria-label.`,
            hintKey: 'nameCause_hint_describedbyNotName',
            params: { targets },
            detail: { cause: 'describedbyNotName' }
          };
        }
        const parent = dom.parentElement(el);
        const parentLabel = parent ? attr(parent, 'aria-label') : '';
        if (
          parentLabel &&
          dom.childElementCount(parent) === 1 &&
          !attr(parent, 'role') &&
          /^(div|span|p)$/.test(tagOf(parent))
        ) {
          const text = parentLabel.length > 40 ? `${parentLabel.slice(0, 39)}…` : parentLabel;
          const parentTag = describeElement(parent);
          return {
            hint: `The aria-label "${text}" is on its parent ${parentTag}, where it names nothing. Move it to this element.`,
            hintKey: 'nameCause_hint_parentAriaLabel',
            params: { text, parentTag },
            detail: { cause: 'parentAriaLabel', text }
          };
        }
        return null;
      };
      if (!o.content) return blankLabel() || notAName();
      return contentNameCause(el) || blankLabel() || notAName();
    } catch {
      return null;
    }
  }
  // nameCause for an element named from its content: text in it that is
  // hidden, or content that is only images or icons that give no name.
  function contentNameCause(el) {
    const tagOf = (n) => lower(dom.tagName(n) || '');
    const hidden = hiddenNameText(el);
    if (hidden) {
      const h = hiddenNameTextHint(hidden);
      return { ...h, detail: { cause: 'hiddenText', ...hidden } };
    }
    // Content that is only images or icons with no name: no text of its own.
    if (HIDDEN_TEXT_RE.test(String(dom.textContent(el) || ''))) return null;
    const named = (n) =>
      trim(dom.getAttribute(n, 'aria-label') || '') || dom.getAttribute(n, 'aria-labelledby');
    // Images and svgs, leaving out an svg inside another.
    const imgs = [...dom.querySelectorAll(el, 'img, svg')].filter((n) => {
      const up = dom.parentElement(n);
      return !(up && dom.closest(up, 'svg') && dom.contains(el, dom.closest(up, 'svg')));
    });
    if (imgs.length > 1) {
      const allEmpty = imgs.every(
        (n) =>
          tagOf(n) === 'img' &&
          !hiddenBy(n) &&
          !named(n) &&
          dom.getAttribute(n, 'alt') !== null &&
          !trim(dom.getAttribute(n, 'alt'))
      );
      if (!allEmpty) return null;
      const count = imgs.length;
      return {
        hint: `Its content is ${count} images, all with alt="", so it gives no name. Give one of them alt text that says what it stands for here, or name the element with aria-label.`,
        hintKey: 'nameCause_hint_imagesEmptyAlt',
        params: { count },
        detail: { cause: 'imagesEmptyAlt', count }
      };
    }
    if (!imgs.length) {
      // An empty element with a class, as an icon font or a CSS background
      // draws: nothing in it gives a name.
      const icons = [...dom.querySelectorAll(el, 'i, span')].filter(
        (n) =>
          trim(dom.getAttribute(n, 'class') || '') &&
          !dom.querySelector(n, '*') &&
          !trim(dom.textContent(n) || '')
      );
      if (!icons.length) {
        // An icon-font character a ::before or ::after draws, on el or on
        // an empty element in it, with no class to name it by: only a
        // document with a layout computes it.
        const empty = [el].concat(
          [...dom.querySelectorAll(el, '*')].filter(
            (n) => !dom.querySelector(n, '*') && !trim(dom.textContent(n) || '')
          )
        );
        for (const n of empty.slice(0, 50)) {
          for (const pseudo of ['::before', '::after']) {
            const gen = contrast.getGeneratedNameText(n, pseudo);
            if (!gen || !gen.glyphs || trim(gen.text)) continue;
            const host = describeElement(n);
            return {
              hint: `Its only content is an icon-font character drawn by CSS (${pseudo} on ${host}), which screen readers can't read as a name. Add visually-hidden text, or name the element with aria-label.`,
              hintKey: 'nameCause_hint_iconGenerated',
              params: { pseudo, host },
              detail: { cause: 'iconGenerated', pseudo, element: tagOf(n) }
            };
          }
        }
        return null;
      }
      if (icons.length !== 1 || named(icons[0])) return null;
      const iconTag = tagOf(icons[0]);
      const cls = trim(dom.getAttribute(icons[0], 'class')).replace(/\s+/g, ' ');
      const iconClass = cls.length > 40 ? `${cls.slice(0, 39)}…` : cls;
      return {
        hint: `Its only content is an empty <${iconTag} class="${iconClass}">, an icon drawn by CSS, which has no text to give a name. Add visually-hidden text, or name the element with aria-label.`,
        hintKey: 'nameCause_hint_iconEmpty',
        params: { iconTag, iconClass },
        detail: { cause: 'iconEmpty', element: iconTag, class: cls }
      };
    }
    const img = imgs[0];
    const imageTag = tagOf(img);
    const hid = hiddenBy(img);
    if (hid) {
      // Hidden by aria-hidden inside el: an icon screen readers skip.
      if (
        hid.hiddenBy !== 'aria-hidden="true"' ||
        hid.element === el ||
        !dom.contains(el, hid.element)
      ) {
        return null;
      }
      return {
        hint: `Its only content is an <${imageTag}> hidden by aria-hidden="true", so screen readers skip it and it gives no name. Add text a screen reader reads (a visually-hidden <span>), or name the element with aria-label.`,
        hintKey: 'nameCause_hint_iconHidden',
        params: { imageTag },
        detail: { cause: 'iconHidden', element: imageTag }
      };
    }
    if (imageTag === 'img') {
      if (named(img)) return null;
      const alt = dom.getAttribute(img, 'alt');
      if (alt === null) {
        return {
          hint: 'Its only content is an image with no alt attribute, so it gives no name. Give the image alt text that says what it stands for here, or name the element with aria-label.',
          hintKey: 'nameCause_hint_imageNoAlt',
          params: {},
          detail: { cause: 'imageNoAlt' }
        };
      }
      if (!trim(alt)) {
        return {
          hint: 'Its only content is an image with alt="", which marks it as decorative, so it gives no name. Give the image alt text that says what it stands for here, or name the element with aria-label.',
          hintKey: 'nameCause_hint_imageEmptyAlt',
          params: {},
          detail: { cause: 'imageEmptyAlt' }
        };
      }
      return null;
    }
    const svgNamed =
      named(img) ||
      [...dom.querySelectorAll(img, 'title')].some((t) =>
        HIDDEN_TEXT_RE.test(dom.textContent(t) || '')
      );
    if (svgNamed) return null;
    return {
      hint: 'Its only content is an <svg> with no name (no <title> or aria-label), so it gives no name. Give the svg a <title> or aria-label that says what it stands for here, or name the element with aria-label.',
      hintKey: 'nameCause_hint_svgNoName',
      params: {},
      detail: { cause: 'svgNoName' }
    };
  }

  // The language tag an almost-right lang value was meant to be, for a
  // message: { kind, suggestion }, kind 'underscore' (en_US, a POSIX locale),
  // 'country' (jp, a country code used as a language code) or 'alpha3' (eng,
  // the ISO 639-2 code of a language with a two-letter one); null when no
  // such fix gives a valid tag.
  const LANG_FROM_COUNTRY = {
    jp: 'ja',
    cz: 'cs',
    dk: 'da',
    gr: 'el',
    cn: 'zh',
    ua: 'uk',
    kr: 'ko',
    il: 'he',
    vn: 'vi'
  };
  const LANG_FROM_ALPHA3 = {
    ara: 'ar',
    ces: 'cs',
    chi: 'zh',
    cze: 'cs',
    dan: 'da',
    deu: 'de',
    dut: 'nl',
    ell: 'el',
    eng: 'en',
    fin: 'fi',
    fra: 'fr',
    fre: 'fr',
    ger: 'de',
    gre: 'el',
    heb: 'he',
    hin: 'hi',
    ita: 'it',
    jpn: 'ja',
    kor: 'ko',
    nld: 'nl',
    nor: 'no',
    pol: 'pl',
    por: 'pt',
    rus: 'ru',
    spa: 'es',
    swe: 'sv',
    tur: 'tr',
    ukr: 'uk',
    zho: 'zh'
  };
  function langTagFix(value) {
    const raw = trim(value);
    if (!raw) return null;
    if (raw.includes('_')) {
      const fixed = raw.replace(/_/g, '-');
      return isValidLanguageTag(fixed) ? { kind: 'underscore', suggestion: fixed } : null;
    }
    const parts = raw.split('-');
    const primary = lower(parts[0]);
    const own = (map) => Object.prototype.hasOwnProperty.call(map, primary);
    const kind = own(LANG_FROM_COUNTRY) ? 'country' : own(LANG_FROM_ALPHA3) ? 'alpha3' : '';
    if (!kind) return null;
    const code = kind === 'country' ? LANG_FROM_COUNTRY[primary] : LANG_FROM_ALPHA3[primary];
    const suggestion = [code].concat(parts.slice(1)).join('-');
    return isValidLanguageTag(suggestion) ? { kind, suggestion } : null;
  }

  // Edits (insert, delete, replace, or swap two neighbours) from a to b.
  function editDistance(a, b) {
    const d = [];
    for (let i = 0; i <= a.length; i++) {
      d.push([i]);
      for (let j = 1; j <= b.length; j++) {
        if (i === 0) {
          d[0].push(j);
          continue;
        }
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let v = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
          v = Math.min(v, d[i - 2][j - 2] + 1);
        d[i].push(v);
      }
    }
    return d[a.length][b.length];
  }

  // The one concrete role a token is a near misspelling of: one edit away
  // for a token of up to five letters, two for a longer one, and no other
  // role as near; '' when none is. Shorter tokens resemble too many words
  // to tell.
  function nearestRole(token) {
    const t = lower(token);
    if (t.length < 4) return '';
    const limit = t.length <= 5 ? 1 : 2;
    let best = '';
    let bestDistance = Infinity;
    let tie = false;
    for (const r of aria.concreteRoles()) {
      // Lengths further apart than the limit are further apart in edits,
      // so a long token is never measured against every role: a 40 KB one
      // took seconds.
      if (Math.abs(t.length - r.length) > limit) continue;
      const d = editDistance(t, r);
      if (d < bestDistance) {
        best = r;
        bestDistance = d;
        tie = false;
      } else if (d === bestDistance) tie = true;
    }
    return bestDistance <= limit && !tie ? best : '';
  }

  // The ARIA attribute an unknown aria-* name is a near misspelling of
  // (aria-lable, aria-value-now): one edit away after aria- for a name of
  // up to five letters, two for a longer one; '' when none is that near.
  function nearestAriaAttr(name) {
    const n = lower(name);
    if (n.slice(0, 5) !== 'aria-' || aria.isValidAriaAttrName(n)) return '';
    const suffix = n.slice(5);
    const limit = suffix.length <= 5 ? 1 : 2;
    let best = '';
    let bestDistance = Infinity;
    for (const a of aria.ariaAttrNames()) {
      // As for a role: a length further off than the limit can't be near.
      if (Math.abs(suffix.length - (a.length - 5)) > limit) continue;
      const d = editDistance(suffix, a.slice(5));
      if (d < bestDistance) {
        best = a;
        bestDistance = d;
      }
    }
    return bestDistance <= limit ? best : '';
  }

  // Words authors write as a role that ARIA calls by another name, each
  // with the role it means; only words with one clear meaning.
  const ROLE_WORDS = {
    icon: 'img',
    image: 'img',
    picture: 'img',
    photo: 'img',
    svg: 'img',
    nav: 'navigation',
    btn: 'button',
    input: 'textbox',
    textfield: 'textbox',
    modal: 'dialog',
    hyperlink: 'link',
    anchor: 'link'
  };

  // Whether an <object> or <embed> loads a resource that is not an image,
  // audio or video (an HTML page, a PDF, text), or Flash, which no current
  // browser runs (support ended in 2021): such a resource renders no
  // non-text content of its own, so 1.1.1 asks nothing of the element (ACT
  // 8fc3b6's applicability). Read from the `type` attribute, or failing that
  // the resource URL's file extension (`data` on an object, `src` on an
  // embed). Only types markup makes known count: an unknown or missing
  // extension returns false, since the resource may well be an image.
  const NON_MEDIA_EXTENSIONS = new Set([
    'htm',
    'html',
    'xhtml',
    'xht',
    'shtml',
    'php',
    'asp',
    'aspx',
    'jsp',
    'txt',
    'xml',
    'json',
    'pdf',
    'csv',
    'swf'
  ]);
  function embedsNonMedia(type, url) {
    const t = String(type || '')
      .trim()
      .toLowerCase()
      .split(';')[0]
      .trim();
    if (t) return !/^(image|audio|video)\//.test(t);
    const m = /\.([a-z0-9]+)$/i.exec(String(url || '').split(/[?#]/)[0]);
    return !!(m && NON_MEDIA_EXTENSIONS.has(m[1].toLowerCase()));
  }

  // A role attribute that gives an element no role because none of its
  // tokens is an ARIA role (role="buton", role="menu-item"): the attribute
  // as written, and the role its first near token misspells ('' when none
  // is near; then word and meant, when a token is a word for a role,
  // ROLE_WORDS).
  // null when the element has no role attribute, an empty one,
  // or one naming a role (an abstract one too, which aria-roles-valid
  // reports apart). The rules that fall back to the element's native role
  // say so, as the reader sees a role attribute in the markup.
  function roleTypo(el) {
    let raw;
    try {
      raw = dom.getAttribute(el, 'role');
    } catch {
      return null;
    }
    // Split as HTML splits tokens: on ASCII whitespace only.
    raw = String(raw == null ? '' : raw);
    const tokens = raw
      .split(/[\t\n\f\r ]+/)
      .filter(Boolean)
      .map((t) => t.toLowerCase());
    if (!tokens.length) return null;
    raw = trim(raw);
    if (tokens.some((t) => aria.isKnownRole(t))) return null;
    let suggestion = '';
    for (const t of tokens) {
      suggestion = nearestRole(t);
      if (suggestion) break;
    }
    if (suggestion) return { written: raw, suggestion };
    // No near misspelling: a word authors often write for a role ARIA
    // names otherwise (role="icon" for img) gives that role as meant.
    for (const t of tokens) {
      if (Object.prototype.hasOwnProperty.call(ROLE_WORDS, t))
        return { written: raw, suggestion, word: t, meant: ROLE_WORDS[t] };
    }
    return { written: raw, suggestion };
  }

  // An element as a reader finds it in the markup, for a message to point
  // at: its start tag with the attributes that give it a role or focus
  // (role, tabindex, href, type, contenteditable), then its text or
  // aria-label, each cut to 40 characters: <span role="button"
  // tabindex="0"> "Fav" (helpers.describeMarkup).
  function describeMarkup(el) {
    const cut = (v) => (v.length > 40 ? v.slice(0, 39) + '…' : v);
    let out = '<' + lower(dom.tagName(el) || '');
    for (const a of ['role', 'tabindex', 'href', 'type', 'contenteditable']) {
      let v = null;
      try {
        v = dom.getAttribute(el, a);
      } catch {}
      if (v != null) out += ' ' + a + '="' + cut(String(v)) + '"';
    }
    out += '>';
    let text = '';
    try {
      text =
        trim(dom.textContent(el)).replace(/\s+/g, ' ') || trim(dom.getAttribute(el, 'aria-label'));
    } catch {}
    return text ? out + ' "' + cut(text) + '"' : out;
  }

  // Statements that do nothing, written without spaces.
  const NO_OP_STATEMENTS = new Set([
    'return',
    'returnfalse',
    'return(false)',
    'void0',
    'void(0)',
    'returnvoid0',
    'returnvoid(0)',
    'event.preventDefault()'
  ]);
  // A handler made only of statements that do nothing, such as
  // onclick="return false", offers no function to operate. Spaces don't
  // matter, and a label before a statement does nothing: in
  // onclick="javascript:void(0)", "javascript:" is one.
  function isNoOpHandler(code) {
    const parts = code
      .split(';')
      .map((p) => p.replace(/^\s*(?:[A-Za-z_$][\w$]*\s*:(?!:)\s*)+/, '').replace(/\s+/g, ''))
      .filter(Boolean);
    return parts.length > 0 && parts.every((p) => NO_OP_STATEMENTS.has(p));
  }

  // Whether a custom element may have a role no script can read: its
  // internals are private, or its class is not defined yet.
  function mayHaveUnreadRole(el) {
    const ei = getCustomElementInternals(el);
    return ei.status === 'unreadable' || ei.undefinedElement === true;
  }

  // What a rule asks when a custom element may set a name, role or state
  // through internals no script can read: the fields of a cantTell
  // occurrence, for helpers.reportOccurrence. kind is 'name', 'role' (attr
  // is then the attribute the role would allow), or an attribute for a state.
  function internalsQuestion(el, kind, attr) {
    const element = lower(dom.tagName(el) || '');
    if (kind === 'role') {
      return {
        summary: `This <${element}> is a custom element with no role in its markup. Its script may give it one that can't be read, so whether its ${attr} is allowed could not be told.`,
        hint: `Check its role in the browser's accessibility tree; if it has none, give it a role that can be named, or remove ${attr}.`,
        i18n: {
          summaryKey: 'internals_summary_cantTell_role',
          hintKey: 'internals_hint_cantTell_role',
          params: { element, attr }
        },
        uncertainty: {
          code: 'not-computable',
          needed: 'Whether the component has a role once its script has run.'
        },
        data: { details: { reasonCode: 'role_internals', attr } }
      };
    }
    if (kind && kind !== 'name') {
      return {
        summary: `This <${element}> is a custom element that may set ${kind} through ElementInternals, which no script can read, so whether it is set could not be told.`,
        hint: `Check the state in the browser's accessibility tree; if it isn't there, set ${kind} on the element.`,
        i18n: {
          summaryKey: 'internals_summary_cantTell_state',
          hintKey: 'internals_hint_cantTell_state',
          params: { element, attr: kind }
        },
        uncertainty: {
          code: 'not-computable',
          needed: `Whether the component sets ${kind} through ElementInternals.`
        },
        data: { details: { reasonCode: 'state_internals', attr: kind } }
      };
    }
    return {
      summary: `This <${element}> is a custom element that may give itself a name through ElementInternals, which no script can read, so whether it has one could not be told.`,
      hint: "Check its name in the browser's accessibility tree or with a screen reader; if it has none, give it an aria-label or visible text.",
      i18n: {
        summaryKey: 'internals_summary_cantTell_name',
        hintKey: 'internals_hint_cantTell_name',
        params: { element }
      },
      uncertainty: {
        code: 'not-computable',
        needed: 'Whether the component names itself through ElementInternals.'
      },
      data: { details: { reasonCode: 'name_internals' } }
    };
  }

  // --- ARIA name primitives (reusable across checks) ---
  function getAriaLabelInfo(el) {
    const flags = [];
    if (!isElement(el))
      return { present: false, value: '', mechanism: 'unsupported', flags: ['notElement'] };

    const ariaLabel = trim(getAttr(el, 'aria-label'));
    if (!ariaLabel) return { present: false, value: '', mechanism: 'aria-label', flags: ['empty'] };

    return { present: true, value: ariaLabel, mechanism: 'aria-label', flags };
  }

  function getAriaLabelledByInfo(el, _ctx, opts) {
    const flags = [];
    if (!isElement(el))
      return { present: false, value: '', mechanism: 'unsupported', flags: ['notElement'] };

    const ariaLabelledBy = trim(getAttr(el, 'aria-labelledby'));
    const reflected = ariaLabelledBy ? [] : getReflectedRefs(el, 'aria-labelledby');
    if (!ariaLabelledBy && !reflected.length)
      return { present: false, value: '', mechanism: 'aria-labelledby', flags: ['missing'] };

    const t = ariaLabelledBy
      ? getTextFromIdRefs(ariaLabelledBy, _ctx, opts, el)
      : getTextFromRefs({ refs: reflected, missing: [], flags: [] }, _ctx, opts);
    for (const f of t.flags) flags.push(f);

    if (!t.text) flags.push('empty');

    return {
      present: !!t.text,
      value: t.text || '',
      mechanism: 'aria-labelledby',
      refsCount: t.refsCount,
      missing: t.missing ? t.missing.slice(0) : [],
      flags
    };
  }

  /**
   * getAriaNameInfo: ARIA-only name, with correct precedence.
   * aria-labelledby (if non-empty) wins over aria-label.
   */
  function getAriaNameInfo(el, _ctx, opts) {
    const flags = [];
    if (!isElement(el))
      return { present: false, value: '', mechanism: 'unsupported', flags: ['notElement'] };

    // accname 2B: an aria-labelledby met while already following one is
    // not followed.
    const lb =
      opts && opts.__inIdRefTraversal
        ? { present: false, value: '' }
        : getAriaLabelledByInfo(el, _ctx, opts);
    if (lb.present && lb.value)
      return {
        present: true,
        value: lb.value,
        mechanism: 'aria-labelledby',
        flags: flags.concat(lb.flags || [])
      };

    const al = getAriaLabelInfo(el);
    if (al.present && al.value)
      return {
        present: true,
        value: al.value,
        mechanism: 'aria-label',
        flags: flags.concat(al.flags || [])
      };

    // If aria-labelledby existed but was empty/unresolvable, preserve that info in flags.
    if (getAttr(el, 'aria-labelledby') != null) flags.push('aria-labelledby-empty-or-unresolvable');
    if (getAttr(el, 'aria-label') != null && !trim(getAttr(el, 'aria-label')))
      flags.push('aria-label-empty');

    // A custom element's default name, from its internals.
    const internals = getInternalsNameInfo(el, _ctx, opts);
    if (internals.status === 'named')
      return { present: true, value: internals.value, mechanism: 'internals', flags };
    if (internals.status === 'unknown') flags.push('internalsUnreadable');

    return { present: false, value: '', mechanism: 'none', flags };
  }

  // Landmark-role naming (nav/main/region/banner/contentinfo/etc.): these
  // roles don't derive a name from content (unlike a button/link), so per
  // the accname spec their only sources are aria-label, aria-labelledby,
  // then a title-attribute fallback. Shared by every landmark rule; title must
  // be included, otherwise e.g. two <nav>s distinguished only by
  // title="navigation" are both seen as unnamed and flagged as duplicates.
  function getLandmarkNameInfo(el, ctx) {
    if (!isElement(el))
      return { present: false, value: '', mechanism: 'unsupported', flags: ['notElement'] };

    const aria = getAriaNameInfo(el, ctx);
    if (aria.present && aria.value) return aria;

    const title = trim(getAttr(el, 'title'));
    if (title) return { present: true, value: title, mechanism: 'title', flags: aria.flags || [] };

    return {
      present: false,
      value: '',
      mechanism: 'none',
      flags: (aria.flags || []).concat(
        title === '' && getAttr(el, 'title') != null ? ['title-empty'] : []
      )
    };
  }

  const lower = (v) => trim(v).toLowerCase();

  // WAI-ARIA 1.2's landmark roles.
  const LANDMARK_ROLES = new Set([
    'banner',
    'complementary',
    'contentinfo',
    'form',
    'main',
    'navigation',
    'region',
    'search'
  ]);

  // Every element that can expose a landmark role, implicitly or through role.
  const LANDMARK_CANDIDATE_SELECTOR =
    'header, footer, main, nav, aside, section, form, search, [role]';

  // The landmark role el exposes to assistive technology, or '' for none.
  // Shared by every landmark rule, so they all agree on what a landmark is.
  //
  // Implicit roles follow HTML-AAM: <header>/<footer> are banner/contentinfo
  // only when not inside sectioning content or <main>; <aside> is
  // complementary unless it sits in sectioning content without a name;
  // <section> and <form> are region and form only when named; <search> is
  // search. An explicit role is the role attribute's first token, as
  // elsewhere in this engine.
  //
  // region and form need a name however the element got the role: Core-AAM
  // maps "region without an accessible name" and "form without an accessible
  // name" to "do not expose the element as a landmark", and Chromium exposes
  // such an element as a generic container.
  function getLandmarkRole(el, ctx) {
    if (!isElement(el)) return '';
    // The resolved role (#91): an attribute naming no known role leaves the
    // element its native landmark, if any. A custom element's internals give
    // its default role, as a tag does.
    const token = aria.getAuthorRole(el);
    let role = '';
    if (token) {
      if (LANDMARK_ROLES.has(token)) role = token;
    } else {
      const tag = lower(dom.tagName(el));
      if (tag === 'header' || tag === 'footer') {
        if (!aria.hasLandmarkScopingAncestor(el, { includeMain: true })) {
          role = tag === 'header' ? 'banner' : 'contentinfo';
        }
      } else if (tag === 'aside') {
        // Named, it stays complementary even inside sectioning content.
        if (!aria.hasLandmarkScopingAncestor(el, { includeMain: false })) role = 'complementary';
        else if (getLandmarkNameInfo(el, ctx).present) role = 'complementary';
      } else if (tag === 'main') role = 'main';
      else if (tag === 'nav') role = 'navigation';
      else if (tag === 'search') role = 'search';
      else if (tag === 'section') role = 'region';
      else if (tag === 'form') role = 'form';
    }
    if ((role === 'region' || role === 'form') && !getLandmarkNameInfo(el, ctx).present) return '';
    return role;
  }

  const safeDocGetById = (id) => {
    const key = trim(id);
    if (!key) return null;

    // Shared cache (per run)
    try {
      if (__idLookupDocCache && __idLookupDocCache.has(key)) {
        __perfInc('idLookup.doc.hit');
        return __idLookupDocCache.get(key) || null;
      }
    } catch {}

    __perfInc('idLookup.doc.miss');
    let el = null;
    try {
      if (document && dom.get(document, 'getElementById')) el = dom.getElementById(document, key);
    } catch {
      el = null;
    }

    try {
      if (__idLookupDocCache) __idLookupDocCache.set(key, el || null);
    } catch {}

    return el || null;
  };

  // The elements of an element root (a scoped or detached subtree, which
  // has no getElementById) by id, the root itself included, the first in
  // tree order for each id, as getElementById gives it. Built once per root
  // per run, and read by the id attribute's value, so any id resolves: a
  // selector can't name an id with a NUL or a lone surrogate, which CSS
  // reads as U+FFFD.
  const __rootIdMap = (r) => {
    let maps;
    try {
      maps = __domSharedCache.idMapsByRoot || (__domSharedCache.idMapsByRoot = new WeakMap());
    } catch {
      maps = null;
    }
    const cached = maps && maps.get(r);
    if (cached) return cached;
    const map = new Map();
    const add = (el) => {
      const v = dom.getAttribute(el, 'id');
      if (v && !map.has(v)) map.set(v, el);
    };
    if (isElement(r)) add(r);
    for (const el of dom.querySelectorAll(r, '[id]')) add(el);
    try {
      if (maps) maps.set(r, map);
    } catch {}
    return map;
  };

  const safeRootQueryById = (id) => {
    // Best-effort for cases where root is not the document (e.g. shadow root-like, fragment roots).
    // Note: IDs are document-global in HTML, but test harnesses may use scoped roots.
    // With multi-region contextSelector, tries each root in turn and
    // returns the first match -- IDs are meant to be document-unique
    // anyway, so at most one root should ever actually contain it.
    const key = trim(id);
    if (!key) return null;
    if (!roots.length) return null;

    try {
      const cacheKey = '#' + key;
      if (__idLookupRootCache && __idLookupRootCache.has(cacheKey)) {
        __perfInc('idLookup.root.hit');
        return __idLookupRootCache.get(cacheKey) || null;
      }
    } catch {}

    __perfInc('idLookup.root.miss');
    let el = null;
    for (const r of roots) {
      if (!r) continue;
      try {
        el =
          typeof dom.get(r, 'getElementById') === 'function'
            ? dom.getElementById(r, key)
            : __rootIdMap(r).get(key) || null;
      } catch {
        el = null;
      }
      if (el) break;
    }

    try {
      const cacheKey = '#' + key;
      if (__idLookupRootCache) __idLookupRootCache.set(cacheKey, el || null);
    } catch {}

    return el || null;
  };

  // The tree an ID reference on `el` resolves in: its shadow root, or its
  // document. IDs are scoped to their tree (HTML's labeled control is "an
  // element in the tree" with that ID; ARIA ID references and `headers` use
  // the same lookup), so a reference never crosses a shadow boundary. Null
  // for a node in no such tree (a detached subtree), where callers keep
  // their document lookup.
  function __idTreeOf(el) {
    try {
      const root = el && dom.get(el, 'getRootNode') ? dom.getRootNode(el) : null;
      return root && typeof dom.get(root, 'getElementById') === 'function' ? root : null;
    } catch {
      return null;
    }
  }

  // The element an ID reference on `from` points to: the first element with
  // that id in `from`'s own tree (see __idTreeOf). For an element in the
  // scanned document this is the cached document lookup.
  function getElementByIdInTree(from, id) {
    const key = trim(id);
    if (!key) return null;
    const tree = __idTreeOf(from);
    if (!tree || tree === document) return safeDocGetById(key) || safeRootQueryById(key);
    try {
      return dom.getElementById(tree, key) || null;
    } catch {
      return null;
    }
  }

  // The elements in el's own tree whose aria-owns names el, in tree order:
  // not el itself nor one inside it, ownerships a browser ignores.
  const __ariaOwnersByTree = new WeakMap();
  function ariaOwnersOf(el) {
    try {
      const id = isElement(el) ? String(dom.getAttribute(el, 'id') || '').trim() : '';
      const tree = id ? __idTreeOf(el) : null;
      if (!tree) return [];
      let byId = __ariaOwnersByTree.get(tree);
      if (!byId) {
        byId = new Map();
        for (const owner of dom.querySelectorAll(tree, '[aria-owns]')) {
          const tokens = String(dom.getAttribute(owner, 'aria-owns') || '').split(/\s+/);
          for (const tok of new Set(tokens.filter(Boolean))) {
            if (!byId.has(tok)) byId.set(tok, []);
            byId.get(tok).push(owner);
          }
        }
        __ariaOwnersByTree.set(tree, byId);
      }
      return (byId.get(id) || []).filter(
        (o) => o !== el && !dom.contains(el, o) && getElementByIdInTree(o, id) === el
      );
    } catch {
      return [];
    }
  }

  // Whether a font draws this text as one ligature glyph, as an icon font
  // does: a ligature name of three characters or more, about 1em wide in the
  // style's font, where its characters drawn one by one are clearly wider or
  // draw nothing. Where the font has not loaded both are drawn alike.
  // Only a font-family list naming a web font the page has loaded is
  // measured: an icon font is one, and most text on a page is in none.
  const __ligatureIconCache = new WeakMap();
  const __fontFamilyName = (f) =>
    String(f || '')
      .trim()
      .replace(/^['"]|['"]$/g, '')
      .replace(/\s+/g, ' ')
      .toLowerCase();
  function __ligatureIconState(doc) {
    let state = __ligatureIconCache.get(doc);
    if (!state) {
      const loaded = new Set();
      const fonts = dom.fonts(doc);
      if (fonts && typeof fonts.forEach === 'function') {
        fonts.forEach((face) => {
          if (face && face.status === 'loaded') loaded.add(__fontFamilyName(face.family));
        });
      }
      state = { loaded, byFamilyList: new Map(), context: undefined, results: new Map() };
      __ligatureIconCache.set(doc, state);
    }
    return state;
  }
  function ligatureIconText(style, text, doc) {
    try {
      const t = String(text || '').trim();
      if (!style || t.length < 3 || !/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(t)) return false;
      if (!doc || !dom.fonts(doc)) return false;
      const state = __ligatureIconState(doc);
      if (!state.loaded.size) return false;
      const families = String(style.fontFamily || '');
      let webFont = state.byFamilyList.get(families);
      if (webFont === undefined) {
        webFont = families.split(',').some((f) => state.loaded.has(__fontFamilyName(f)));
        state.byFamilyList.set(families, webFont);
      }
      if (!webFont) return false;
      const size = Number.parseFloat(style.fontSize);
      const ligatures = String(style.fontVariantLigatures || '');
      const features = String(style.fontFeatureSettings || '');
      if (!(size > 0) || /none|no-common-ligatures/.test(ligatures)) return false;
      if (/["']liga["']\s+(?:0|off)/.test(features)) return false;
      if (state.context === undefined) {
        const canvas = dom.createElement(doc, 'canvas');
        state.context = canvas && canvas.getContext ? canvas.getContext('2d') : null;
      }
      const ctx = state.context;
      if (!ctx) return false;
      const font = `${style.fontStyle || 'normal'} ${style.fontWeight || '400'} ${size}px ${style.fontFamily}`;
      const key = `${font}|${t}`;
      if (state.results.has(key)) return state.results.get(key);
      ctx.font = font;
      const em = (s) => ctx.measureText(s).width / size;
      const word = em(t);
      let apart = 0;
      for (const ch of t) apart += em(ch);
      const result =
        word >= 0.5 && word <= 1.6 && Math.abs(apart - word) > 0.5 * Math.max(apart, word);
      state.results.set(key, result);
      return result;
    } catch {
      return false;
    }
  }

  // A closed <details> shows only its summary: its first <summary> child,
  // which stays on the page as the toggle. Every other descendant is hidden,
  // including another <summary> and anything in an open <details> nested in
  // it. The walk is over the composed ancestors, so a shadow root's content
  // inside a closed <details>, and light-DOM content slotted into one, count
  // too. The <details> element itself is not hidden by its own state.
  const __inClosedDetails = new WeakMap();
  function inClosedDetailsContent(node) {
    try {
      if (!isElement(node)) return false;
      return holdsUpFlatTree(__inClosedDetails, node, (child, a) => {
        if (!isElement(a) || (dom.localName(a) || '').toLowerCase() !== 'details') return false;
        if (dom.hasAttribute(a, 'open')) return false;
        const isToggle =
          (dom.localName(child) || '').toLowerCase() === 'summary' &&
          dom.parentNode(child) === a &&
          firstSummaryChild(a) === child;
        return !isToggle;
      });
    } catch {}
    return false;
  }

  function firstSummaryChild(details) {
    for (let c = dom.firstElementChild(details); c; c = dom.nextElementSibling(c)) {
      if ((dom.localName(c) || '').toLowerCase() === 'summary') return c;
    }
    return null;
  }

  function isPlatformFocusable(el) {
    if (!isElement(el) || hasBlockingInert(el)) return false;
    const tag = (dom.tagName(el) || '').toLowerCase();
    const type =
      (dom.get(el, 'getAttribute') && (dom.getAttribute(el, 'type') || '').toLowerCase()) || '';
    const disabled = !!(dom.get(el, 'matches') && dom.matches(el, ':disabled'));
    if (disabled) return false;

    if (tag === 'a') {
      // An SVG <a> may carry its link as xlink:href.
      const href =
        (dom.get(el, 'getAttribute') && dom.getAttribute(el, 'href')) ||
        (dom.namespaceURI(el) === 'http://www.w3.org/2000/svg' &&
          dom.getAttribute(el, 'xlink:href'));
      if (href && href.trim()) return true;
    }
    if (tag === 'area') {
      // Engine policy: treat <area href> as focusable when it's part of a
      // *used* image map. Without href an <area> is not a hyperlink at all
      // per the HTML spec, so it falls through to the generic tabindex
      // check below, same as any other non-interactive element.
      const href = dom.get(el, 'getAttribute') && dom.getAttribute(el, 'href');
      if (href && href.trim()) {
        const map = getClosestMap(el);
        if (map && getImagesUsingMap(map).length) return true;
      }
    }
    if (tag === 'input') {
      if (type !== 'hidden') return true;
    }
    if (tag === 'select' || tag === 'textarea' || tag === 'button' || tag === 'summary')
      return true;
    // A frame and a media element with native controls take focus and sit in
    // the tab order in Chromium and Firefox, whatever they hold. <video>
    // without controls is focusable in Firefox only, and <embed>/<object>
    // depend on the type of what they embed, so neither is counted.
    if (tag === 'iframe' || tag === 'frame') return true;
    if (
      (tag === 'audio' || tag === 'video') &&
      dom.get(el, 'hasAttribute') &&
      dom.hasAttribute(el, 'controls')
    )
      return true;
    if (dom.get(el, 'hasAttribute') && dom.hasAttribute(el, 'contenteditable')) {
      // contenteditable="false" explicitly disables the editing host
      // and does not by itself add the element to the tab order.
      const ceVal = lower(getAttr(el, 'contenteditable'));
      if (ceVal !== 'false') return true;
    }

    const tabindex = dom.get(el, 'getAttribute') && dom.getAttribute(el, 'tabindex');
    if (tabindex != null && parseHtmlInteger(tabindex) !== null) return true;

    return false;
  }

  function getIdRefReverseIndex(scopeObj) {
    // Reverse index: id token -> referencing elements (aria-labelledby / aria-describedby)
    // Built once per scope per run. Deterministic: querySelectorAll order is document order.
    if (!scopeObj || !dom.get(scopeObj, 'querySelectorAll')) return null;

    if (!__idRefReverseIndexByScope) {
      __perfInc('idrefReverseIndex.nocache');
      return null;
    }

    try {
      const cached = __idRefReverseIndexByScope.get(scopeObj);
      if (cached) {
        __perfInc('idrefReverseIndex.hit');
        return cached;
      }
    } catch {
      __perfInc('idrefReverseIndex.nocache');
      return null;
    }

    __perfInc('idrefReverseIndex.miss');

    const idx = new Map();
    let refs;
    try {
      refs = [...dom.querySelectorAll(scopeObj, '[aria-labelledby],[aria-describedby]')];
    } catch {
      refs = [];
    }

    for (const el of refs) {
      if (!isElement(el)) continue;

      // Parse tokens deterministically
      const lb = trim(getAttr(el, 'aria-labelledby'));
      const db = trim(getAttr(el, 'aria-describedby'));

      // Avoid pushing same element twice for the same token when both attrs contain it.
      const pushed = new Set();

      if (lb) {
        const parts = lb.split(/\s+/).filter(Boolean);
        for (const t of parts) {
          const tok = trim(t);
          if (!tok || pushed.has(tok)) continue;
          pushed.add(tok);
          const arr = idx.get(tok);
          if (arr) arr.push(el);
          else idx.set(tok, [el]);
        }
      }

      if (db) {
        const parts = db.split(/\s+/).filter(Boolean);
        for (const t of parts) {
          const tok = trim(t);
          if (!tok || pushed.has(tok)) continue;
          pushed.add(tok);
          const arr = idx.get(tok);
          if (arr) arr.push(el);
          else idx.set(tok, [el]);
        }
      }
    }

    try {
      __idRefReverseIndexByScope.set(scopeObj, idx);
      __perfInc('idrefReverseIndex.build');
    } catch {
      // ignore cache set errors
    }

    return idx;
  }

  // The elements whose aria-hidden ID-reference exception is being decided
  // right now, up the call stack. A reference from one of them can't make
  // another visible, since its own answer waits on this one: an element
  // that labels itself (aria-labelledby="x" on #x), or two that label each
  // other, looped until the stack overflowed and the rule failed with an
  // error.
  const __idrefInProgress = new Set();
  // How many references were skipped because their own answer was still
  // being worked out. An answer reached after such a skip, inside another
  // element's walk, is provisional: it holds for that walk, not for the
  // element, so it isn't cached (isAccTreeEligible). Caching it made the
  // first element asked decide for the rest, so a rule gave one verdict
  // alone and another in a full scan.
  let __idrefCuts = 0;

  function isReferencedByVisibleIdRef(node) {
    if (!document || !isElement(node)) return false;
    const id = dom.get(node, 'getAttribute') && dom.getAttribute(node, 'id');
    const idTok = id && id.trim ? id.trim() : '';
    if (!idTok) return false;

    // Only an element in the same tree can reference it (see __idTreeOf).
    const tree = __idTreeOf(node) || document;

    // Prefer reverse-index lookup (single build per run) over repeated querySelectorAll per node.
    const idx = getIdRefReverseIndex(tree);
    if (idx && typeof idx.get === 'function') {
      let refs;
      try {
        refs = idx.get(idTok) || null;
      } catch {
        refs = null;
      }
      if (refs && refs.length) {
        for (const ref of refs) {
          if (!isElement(ref)) continue;
          if (__idrefInProgress.has(ref)) {
            __idrefCuts++;
            continue;
          }
          const elig = isAccTreeEligible(ref);
          if (elig && elig.eligible) return true;
        }
        return false;
      }
      // If index exists but no references, short-circuit.
      return false;
    }

    // Fallback to querySelectorAll when cache is unavailable.
    const idSel = __escapeAttrValue(idTok);
    let refs;
    try {
      refs = [
        ...dom.querySelectorAll(tree, '[aria-labelledby~="' + idSel + '"]'),
        ...dom.querySelectorAll(tree, '[aria-describedby~="' + idSel + '"]')
      ];
    } catch {
      refs = [];
    }
    for (const ref of refs) {
      if (!isElement(ref)) continue;
      if (__idrefInProgress.has(ref)) {
        __idrefCuts++;
        continue;
      }
      const elig = isAccTreeEligible(ref);
      if (elig && elig.eligible) return true;
    }
    return false;
  }

  // Memoized per element and per effective exclude list. Every rule queries
  // through here, so the uncached form re-walked each element's ancestor
  // chain once per selector per rule; the memo makes the whole document cost
  // one walk. An element is excluded when it or an ancestor matches, so a
  // parent's answer settles its descendants.
  function __warnBadExclude(selector) {
    try {
      const seen =
        __domSharedCache.badExcludeSelectors instanceof Set
          ? __domSharedCache.badExcludeSelectors
          : (__domSharedCache.badExcludeSelectors = new Set());
      if (seen.has(selector)) return;
      seen.add(selector);
      console.warn(
        '[surea11y] excludeSelectors: "' +
          selector +
          '" is not a valid CSS selector and excludes nothing; the other selectors still apply.'
      );
    } catch {}
  }

  function isExcluded(el) {
    const eff = __getEffectiveExcludeSelectors();
    if (!eff.length || !el || !dom.get(el, 'matches')) return false;

    const memo = __getExcludedCacheForOpts();
    if (memo) {
      const hit = memo.get(el);
      if (hit !== undefined) {
        __perfInc('excluded.hit');
        return hit;
      }
      __perfInc('excluded.miss');
    }

    let result = false;
    for (let i = 0; i < eff.length; i++) {
      try {
        if (dom.matches(el, eff[i])) {
          result = true;
          break;
        }
      } catch {
        // An unparseable selector matches nothing rather than excluding
        // everything; the remaining selectors still apply. Said once per
        // scan, so a typo does not go unnoticed.
        __warnBadExclude(eff[i]);
      }
    }
    if (!result) {
      // A shadow root's content descends from its host (a shadow-including
      // descendant, in DOM's terms), so an excluded host excludes it too.
      let parent = dom.parentElement(el);
      if (!parent) {
        const node = dom.parentNode(el);
        if (node && dom.nodeType(node) === 11) parent = dom.host(node) || null;
      }
      result = parent ? isExcluded(parent) : false;
    }

    if (memo) {
      try {
        memo.set(el, result);
      } catch {
        // Non-Element keys (a detached node reached through parentElement)
        // simply go uncached.
      }
    }
    return result;
  }

  // Whether an occurrence a rule reported lies in an excluded area, however
  // the rule named its element: a node (an element, or a text node, read
  // through the element or shadow host that holds it), or only a selector,
  // read against the document as buildStructuralPath re-finds it. An element
  // in a frame's document is excluded when the frame is, so the walk goes on
  // from the frame element up to the scanned document.
  function isOccurrenceExcluded(occ) {
    if (!__getEffectiveExcludeSelectors().length || !occ || typeof occ !== 'object') return false;
    let node = (Object.prototype.hasOwnProperty.call(occ, '__node') && occ.__node) || null;
    if (!node) {
      const selector = occ.selector;
      if (!selector || typeof selector !== 'string' || !document) return false;
      // A selector inside a shadow tree holds only there; read against the
      // document it would name another element.
      if (Array.isArray(occ.shadowHostSelectors) && occ.shadowHostSelectors.length) return false;
      try {
        node = dom.querySelector(document, selector);
      } catch {
        node = null;
      }
      if (!node) return false;
    }
    for (let guard = 0; node && guard < 64; guard++) {
      if (dom.nodeType(node) !== 1) {
        let up = dom.parentElement(node);
        if (!up) {
          const parent = dom.parentNode(node);
          up = parent && dom.nodeType(parent) === 11 ? dom.host(parent) || null : null;
        }
        node = up;
        continue;
      }
      if (isExcluded(node)) return true;
      let doc;
      try {
        doc = dom.ownerDocument(node);
      } catch {
        doc = null;
      }
      if (!doc || !document || doc === document) return false;
      let frame;
      try {
        const view = dom.defaultView(doc);
        frame = view ? dom.get(view, 'frameElement') : null;
      } catch {
        // A cross-origin parent hides its frame element.
        frame = null;
      }
      node = frame || null;
    }
    return false;
  }

  function queryAll(sel) {
    if (!roots.length) return [];
    const out = [];
    const seen = new Set();
    // Per root: self-match first (matching the original single-root
    // ordering), then descendants, deduped across all roots -- matters
    // when multiple contextSelector regions overlap/nest, so an element
    // reachable from more than one root is only ever reported once.
    for (const r of roots) {
      if (!r) continue;
      // querySelectorAll never returns its own context node, only
      // descendants, so an attribute/role selector can never match `r`
      // itself this way. In the default (unscoped) case `r` is
      // `document.documentElement` (the <html> element), so without this
      // self-match every rule using this helper would be blind to an issue
      // asserted directly on <html> (e.g. `<html role="...">`, `[lang]`,
      // any `[aria-*]`).
      if (dom.nodeType(r) === 1 && typeof dom.get(r, 'matches') === 'function' && !seen.has(r)) {
        try {
          if (dom.matches(r, sel)) {
            seen.add(r);
            out.push(r);
          }
        } catch {}
      }
      try {
        const list = dom.querySelectorAll(r, sel);
        for (const el of list) {
          if (el && !seen.has(el)) {
            seen.add(el);
            out.push(el);
          }
        }
      } catch {
        // skip this root, keep results from the others
      }
    }
    return out;
  }

  // keepExcluded (internal): excluded elements stay in, for a rule that reads
  // the whole page as context (queryAllSmart's { excluded: true }).
  function queryAllDeep(sel, keepExcluded = false) {
    const out = (el) => !keepExcluded && isExcluded(el);
    if (!roots.length) return [];
    // Performance note:
    // Avoid the old "querySelectorAll('*')" approach which is O(N) per shadow host
    // and explodes on huge DOMs. Instead, walk shadow roots only and run the selector
    // in each root once. This keeps work proportional to the number of shadow roots.
    const results = [];
    const seen = new Set();
    const visitedRoots = new Set();

    const pushMatches = (scope) => {
      if (!scope || !dom.get(scope, 'querySelectorAll')) return;
      let els;
      try {
        els = dom.querySelectorAll(scope, sel);
      } catch {
        els = [];
      }
      // NodeList is iterable; no copy, to reduce allocations.
      for (const el of els) {
        if (el && !seen.has(el) && !out(el)) {
          seen.add(el);
          results.push(el);
        }
      }
      // Same root-self-match gap as queryAll above: querySelectorAll
      // never returns `scope` itself, so a shadow-root host element
      // (or the top-level <html> root) matching `sel` directly would
      // otherwise be invisible here too.
      if (
        dom.nodeType(scope) === 1 &&
        typeof dom.get(scope, 'matches') === 'function' &&
        !seen.has(scope) &&
        !out(scope)
      ) {
        try {
          if (dom.matches(scope, sel)) {
            seen.add(scope);
            results.push(scope);
          }
        } catch {}
      }
    };

    const collectShadowRoots = (scope) => {
      if (!scope || !dom.get(scope, 'querySelectorAll')) return [];

      // Cache shadow root discovery per root to avoid repeated querySelectorAll('*') walks.
      // With an exclude list (global ∪ active rule-scoped excludes), the
      // roots under excluded hosts are left out, so the cache is
      // partitioned by that list's key: rules with different effective
      // lists never share results.
      const cache = __getShadowRootsCache(keepExcluded);
      if (cache) {
        try {
          const cached = cache.get(scope);
          if (cached) {
            __perfInc('shadowRoots.hit');
            return cached;
          }
          __perfInc('shadowRoots.miss');

          let hosts = [];
          try {
            hosts = dom.querySelectorAll(scope, '*');
          } catch {
            hosts = [];
          }

          const roots = [];
          for (const el of hosts) {
            if (!el || dom.nodeType(el) !== 1) continue;
            if (out(el)) continue;
            const sr = dom.shadowRoot(el);
            if (sr) roots.push(sr);
          }

          try {
            cache.set(scope, roots);
          } catch {
            __perfInc('shadowRoots.nocache');
          }
          return roots;
        } catch {
          __perfInc('shadowRoots.nocache');
          // fall through to uncached path
        }
      } else {
        __perfInc('shadowRoots.nocache');
      }

      // Uncached path (preserves excludeSelectors filtering semantics).
      let hosts;
      try {
        hosts = dom.querySelectorAll(scope, '*');
      } catch {
        hosts = [];
      }
      const roots = [];
      for (const el of hosts) {
        if (!el || dom.nodeType(el) !== 1) continue;
        if (out(el)) continue;
        const sr = dom.shadowRoot(el);
        if (sr) roots.push(sr);
      }
      return roots;
    };

    // Seed the BFS queue with every resolved context root (not just one)
    // -- the existing shadow-root discovery loop below already
    // generalizes to multiple starting points without further changes,
    // since it was already a growing queue, not a single fixed root.
    const q = roots.slice();
    for (let qi = 0; qi < q.length; qi++) {
      const curRoot = q[qi];
      if (!curRoot || visitedRoots.has(curRoot)) continue;
      visitedRoots.add(curRoot);

      pushMatches(curRoot);

      // querySelectorAll('*') never returns curRoot itself, so a scope
      // that is a shadow host would leave out its own shadow root.
      if (dom.nodeType(curRoot) === 1 && dom.shadowRoot(curRoot) && !out(curRoot)) {
        q.push(dom.shadowRoot(curRoot));
      }
      const childShadowRoots = collectShadowRoots(curRoot);
      for (const sr of childShadowRoots) q.push(sr);
    }

    return results;
  }

  // The style sheets that style the page: the document's, linked and
  // adopted, then those of each open shadow root, each with the root it
  // applies in ({ sheet, root }). The shadow roots are found once per run.
  function getStyleSheets() {
    const roots = documentRoots();
    const out = [];
    for (const root of roots) {
      for (const name of ['styleSheets', 'adoptedStyleSheets']) {
        try {
          for (const sheet of dom.get(root, name) || []) if (sheet) out.push({ sheet, root });
        } catch {}
      }
    }
    return out;
  }

  // Content no rule should judge. `modalInert` is the page behind an open
  // modal dialog, which the browser makes inert (see getOpenModalDialogs):
  // a scan taken while one is open judges the dialog, not what it covers.
  const HARD_HIDDEN_REASONS = new Set([
    'modalInert',
    'displayNone',
    'hiddenAttr',
    'detailsClosed',
    'templateContent',
    'nonRenderedElement',
    'inputHidden',
    'visibilityHidden',
    'contentVisibilityHidden'
  ]);

  // Whether the default hidden-content policy leaves `el` out: the filter
  // queryAllSmart applies to what it finds, for a rule that reaches elements
  // another way (a container's descendants, the other side of a
  // relationship). Always false under includeHiddenElements:true.
  //
  // Inert content is left out too, as the page behind a modal is: an
  // [inert] subtree (and the button a customizable <select> draws itself
  // with, see hasBlockingInert) is out of the accessibility tree, takes no
  // focus and no click, so no rule about what assistive technology gets or
  // what a user can operate judges it. It is still drawn, so a rule about
  // how content looks (text spacing, orientation) passes { inert: true }
  // to keep it, as the contrast scan keeps it.
  function isHiddenContent(el, opts) {
    if (includeHiddenElements) return false;
    const keepInert = !!(opts && opts.inert === true);
    // Kept with the element's eligibility, except where it is inert: the
    // answer then depends on opts.
    const cache = __getEligibilityAccCacheForScope();
    const known = cache ? cache.get(el) : undefined;
    if (known && known.hiddenContent !== undefined) return known.hiddenContent;
    const hidden = __isHiddenContentUncached(el, keepInert);
    const entry = cache ? cache.get(el) : undefined;
    if (entry && !entry.reasons.includes('inert')) entry.hiddenContent = hidden;
    return hidden;
  }

  function __isHiddenContentUncached(el, keepInert) {
    try {
      const vis = isAccTreeEligible(el);
      if (!vis || vis.eligible !== false) return false;
      const reasons = Array.isArray(vis.reasons) ? vis.reasons : [];
      for (const r of reasons) {
        if (HARD_HIDDEN_REASONS.has(r)) return true;
        if (r === 'inert' && !keepInert) return true;
      }

      // `isAccTreeEligible` can short-circuit on an inert ancestor
      // before it reaches an outer hard-hidden ancestor (e.g.
      // display:none wrapper) or an open modal dialog. In that case the
      // node is still hidden, or behind the modal, and is excluded by the
      // default hidden-content policy.
      if (reasons.includes('inert')) {
        if (isModalInert(el)) return true;
        const domVis = isDomVisibleEligible(el, null, {
          visibilityMode: 'styleOnly',
          disableGeometry: true,
          ignoreOpacity: true
        });
        const domReasons = Array.isArray(domVis && domVis.reasons) ? domVis.reasons : [];
        for (const r of domReasons) {
          if (HARD_HIDDEN_REASONS.has(r)) return true;
        }
      }
    } catch {}
    return false;
  }

  // The role selectors in a selector list, for queryAllSmart's
  // internalsRoles: a part that is only a role attribute selector,
  // [role~="button" i] or [role="button"], gives its role, and a bare [role]
  // gives '*', any role. Other parts give nothing.
  function __roleSelectorRoles(sel) {
    const roles = new Set();
    let depth = 0;
    let quote = '';
    let part = '';
    const parts = [];
    for (const c of String(sel)) {
      if (quote) {
        if (c === quote) quote = '';
      } else if (c === '"' || c === "'") quote = c;
      else if (c === '(' || c === '[') depth++;
      else if (c === ')' || c === ']') depth--;
      else if (c === ',' && depth === 0) {
        parts.push(part);
        part = '';
        continue;
      }
      part += c;
    }
    parts.push(part);
    for (const p of parts) {
      const m =
        /^\[\s*role\s*(?:(~?=)\s*(?:"([^"]*)"|'([^']*)'|([^\s\]]+))\s*(?:[iIsS]\s*)?)?\]$/.exec(
          trim(p)
        );
      if (!m) continue;
      if (!m[1]) roles.add('*');
      else roles.add(lower(m[2] != null ? m[2] : m[3] != null ? m[3] : m[4]));
    }
    return roles;
  }

  // Custom elements whose ElementInternals give them a role their role
  // attribute doesn't override, with that role, in tree order, as
  // { entries: [{ el, role }], order }: what a role selector misses, since
  // no attribute carries the role. `order` maps every element walked to its
  // place, for merging. Found once per scan and exclude list (a rule's own
  // excludeSelectors narrow the walk), and only when a rule asks.
  const __internalsRoleWalks = new Map();
  function __getInternalsRoleWalk() {
    const key = __getSelectorOptsKey();
    const cached = __internalsRoleWalks.get(key);
    if (cached) return cached;
    const entries = [];
    const all = includeShadowDom ? queryAllDeep('*') : queryAll('*');
    for (const el of all) {
      let name;
      try {
        name = dom.localName(el);
      } catch {
        continue;
      }
      if (!name || String(name).indexOf('-') === -1 || aria.getExplicitRole(el)) continue;
      const role = aria.getInternalsRole(el);
      if (role) entries.push({ el, role });
    }
    let order = null;
    if (entries.length) {
      order = new Map();
      all.forEach((el, i) => order.set(el, i));
    }
    const walk = { entries, order };
    __internalsRoleWalks.set(key, walk);
    return walk;
  }

  // The custom elements in the scanned part of the page whose internals give
  // them a role their role attribute doesn't override, as { el, role }, in
  // tree order, hidden ones included. For a rule that looks for such roles
  // inside a container, where a CSS selector can't name them.
  function getInternalsRoleElements() {
    return __getInternalsRoleWalk().entries.map(({ el, role }) => ({ el, role }));
  }

  // `opts.inert: true` keeps inert content, for a rule about how content
  // looks (isHiddenContent).
  function queryAllSmart(sel, opts) {
    // { excluded: true } keeps the elements excludeSelectors leaves out, for
    // a rule that reads the whole page as context (a page's outline, its
    // level-one heading) and reports nothing on them (isExcluded tells).
    const keepExcluded = !!(opts && opts.excluded === true);
    let list = includeShadowDom ? queryAllDeep(sel, keepExcluded) : queryAll(sel);

    // { internalsRoles: true } adds the custom elements whose internals give
    // them a role the selector's role attribute selectors name: a rule that
    // selects [role~="button" i] gets a component that is a button by its
    // ElementInternals too. A rule scoped to the role attribute leaves it out.
    if (opts && opts.internalsRoles === true) {
      const roles = __roleSelectorRoles(sel);
      const walk = roles.size ? __getInternalsRoleWalk() : null;
      if (walk && walk.entries.length) {
        const seen = new Set(list);
        const extra = walk.entries.filter(
          ({ el, role }) => !seen.has(el) && (roles.has('*') || roles.has(role))
        );
        if (extra.length) {
          const at = (el) => (walk.order.has(el) ? walk.order.get(el) : -1);
          list = list.concat(extra.map((e) => e.el)).sort((a, b) => at(a) - at(b));
        }
      }
    }

    // { listenerTypes: [...] } adds the elements the listener hook saw a
    // listener of one of those types on: a rule that selects [onclick] gets
    // an element given a click listener from script too. Nothing without
    // the hook.
    if (opts && Array.isArray(opts.listenerTypes) && opts.listenerTypes.length) {
      const walk = __getListenerWalk(opts.listenerTypes);
      if (walk.entries.length) {
        const seen = new Set(list);
        const added = walk.entries.filter((el) => !seen.has(el));
        if (added.length) {
          const at = (el) => (walk.order.has(el) ? walk.order.get(el) : -1);
          list = list.concat(added).sort((a, b) => at(a) - at(b));
        }
      }
    }

    // Global hidden-content policy: skip nodes that are fully excluded from
    // rendered visibility by default (unless includeHiddenElements:true).
    if (!includeHiddenElements) list = list.filter((el) => !isHiddenContent(el, opts));

    return __getEffectiveExcludeSelectors().length && !keepExcluded
      ? list.filter((el) => !isExcluded(el))
      : list;
  }

  // Same deep query as queryAllSmart (shadow roots when includeShadowDom,
  // context scope, excludeSelectors) but with no hidden-content filter:
  // elements inside `hidden`, `display:none`, closed <details> and the like
  // are returned whatever includeHiddenElements says. For rules that judge
  // the markup itself rather than what is rendered (validity, presentational
  // markup). <template> content is not part of the DOM tree and stays out,
  // as it does for the W3C validator.
  function queryAllSource(sel) {
    const list = includeShadowDom ? queryAllDeep(sel) : queryAll(sel);
    return __getEffectiveExcludeSelectors().length ? list.filter((el) => !isExcluded(el)) : list;
  }

  // The document's doctype, classified. Verdicts that depend on the HTML
  // version (a requirement that applies to HTML5 only, lang read as lang or
  // xml:lang by version, an element presentational only before HTML5) read
  // `kind`:
  //   'html5'   name html, no public id, no system id or about:legacy-compat
  //   'xhtml10' a public id of XHTML 1.0 (strict, transitional, frameset)
  //   'xhtml11' any other W3C XHTML public id: 1.1, Basic, 1.1 plus MathML
  //             (and SVG), XHTML+RDFa
  //   'html4'   a W3C or IETF HTML public id: 2.0, 3.2, 4.0, 4.01, 4.01+RDFa
  //   'other'   any other doctype, including a name other than html
  //   'none'    no doctype
  // Public ids are compared case-insensitively, as HTML's parser does.
  function getDoctypeInfo() {
    const doctype = document ? dom.doctype(document) : null;
    if (!doctype) return { kind: 'none', name: '', publicId: '', systemId: '' };
    const name = String(doctype.name || '');
    const publicId = String(doctype.publicId || '');
    const systemId = String(doctype.systemId || '');
    const pub = publicId.trim().toUpperCase();
    let kind = 'other';
    if (name.toLowerCase() === 'html') {
      if (!publicId && (!systemId || systemId === 'about:legacy-compat')) kind = 'html5';
      else if (pub.startsWith('-//W3C//DTD XHTML 1.0 ')) kind = 'xhtml10';
      else if (pub.startsWith('-//W3C//DTD XHTML')) kind = 'xhtml11';
      else if (pub.startsWith('-//W3C//DTD HTML ') || pub.startsWith('-//IETF//DTD HTML'))
        kind = 'html4';
    }
    return { kind, name, publicId, systemId };
  }

  // -------------------------------------------------------------------------
  // Per-run shared caches (DOM helpers)
  // -------------------------------------------------------------------------
  try {
    const w =
      realmWindow ||
      (document && dom.defaultView(document)) ||
      (typeof global !== 'undefined' && global.window ? global.window : null);

    if (w) {
      // The window's own cache, with no prototype: a value a page's script
      // put on Object.prototype is never read as one (round 12, R12F-1 to
      // R12F-6).
      const ownKey = (o, k) => Object.prototype.hasOwnProperty.call(o, k) && o[k];
      // Defined, not assigned: a read-only value of that name on
      // Object.prototype refuses none (round 12, R12F-6).
      // A key the window has already (a setter a test puts there) is set as
      // it is; only a new one is defined.
      const defineOwn = (o, k) => {
        if (Object.prototype.hasOwnProperty.call(o, k)) o[k] = Object.create(null);
        else {
          Object.defineProperty(o, k, {
            value: Object.create(null),
            writable: true,
            enumerable: true,
            configurable: true
          });
        }
      };
      if (!ownKey(w, '__a11ycoreSharedCache')) defineOwn(w, '__a11ycoreSharedCache');
      const shared = w.__a11ycoreSharedCache;
      if (!ownKey(shared, 'dom')) shared.dom = Object.create(null);
      __domSharedCache = shared.dom;
    }
  } catch {
    __domSharedCache = Object.create(null);
  }

  // Selector cache (per element), partitioned by __selectorOptsKey since
  // built selectors depend on includeShadowDom/excludeSelectors.
  try {
    __selectorCache =
      __domSharedCache.selectorCache instanceof Map
        ? __domSharedCache.selectorCache
        : (__domSharedCache.selectorCache = new Map());
  } catch {
    __selectorCache = null;
  }

  function __getSelectorCacheForOpts() {
    if (!__selectorCache) return null;
    try {
      const key = __getSelectorOptsKey();
      let wm = __selectorCache.get(key);
      if (!(wm instanceof WeakMap)) {
        wm = new WeakMap();
        __selectorCache.set(key, wm);
      }
      return wm;
    } catch {
      return null;
    }
  }

  // Exclusion results (per element), partitioned by the same key as the
  // selector cache: the effective exclude list changes as the active rule's
  // rule-scoped excludes change.
  try {
    __excludedCache =
      __domSharedCache.excludedCache instanceof Map
        ? __domSharedCache.excludedCache
        : (__domSharedCache.excludedCache = new Map());
  } catch {
    __excludedCache = null;
  }

  function __getExcludedCacheForOpts() {
    if (!__excludedCache) return null;
    try {
      const key = __getSelectorOptsKey();
      let wm = __excludedCache.get(key);
      if (!(wm instanceof WeakMap)) {
        wm = new WeakMap();
        __excludedCache.set(key, wm);
      }
      return wm;
    } catch {
      return null;
    }
  }

  try {
    __outerHtmlCache =
      __domSharedCache.outerHtmlCache instanceof WeakMap
        ? __domSharedCache.outerHtmlCache
        : (__domSharedCache.outerHtmlCache = new WeakMap());
  } catch {
    __outerHtmlCache = null;
  }

  try {
    __siblingIndexCache =
      __domSharedCache.siblingIndexCache instanceof WeakMap
        ? __domSharedCache.siblingIndexCache
        : (__domSharedCache.siblingIndexCache = new WeakMap());
  } catch {
    __siblingIndexCache = null;
  }

  // ID lookups: cache getElementById / root.querySelector(#id) results within a run
  try {
    __idLookupDocCache =
      __domSharedCache.idLookupDocCache instanceof Map
        ? __domSharedCache.idLookupDocCache
        : (__domSharedCache.idLookupDocCache = new Map());
  } catch {
    __idLookupDocCache = null;
  }

  try {
    __idLookupRootCache =
      __domSharedCache.idLookupRootCache instanceof Map
        ? __domSharedCache.idLookupRootCache
        : (__domSharedCache.idLookupRootCache = new Map());
  } catch {
    __idLookupRootCache = null;
  }

  // IDREF resolution in a shadow root (or another document): per tree
  try {
    __idRefCacheByTree =
      __domSharedCache.idRefCacheByTree instanceof WeakMap
        ? __domSharedCache.idRefCacheByTree
        : (__domSharedCache.idRefCacheByTree = new WeakMap());
  } catch {
    __idRefCacheByTree = null;
  }

  // IDREF resolution: cache resolveIdRefs results (root-scoped) within a run
  try {
    __idRefCacheByRoot =
      __domSharedCache.idRefCacheByRoot instanceof WeakMap
        ? __domSharedCache.idRefCacheByRoot
        : (__domSharedCache.idRefCacheByRoot = new WeakMap());
  } catch {
    __idRefCacheByRoot = null;
  }

  // Reverse index for aria-labelledby/aria-describedby -> id token
  try {
    __idRefReverseIndexByScope =
      __domSharedCache.idRefReverseIndexByScope instanceof WeakMap
        ? __domSharedCache.idRefReverseIndexByScope
        : (__domSharedCache.idRefReverseIndexByScope = new WeakMap());
  } catch {
    __idRefReverseIndexByScope = null;
  }

  // Selector uniqueness index (per scope) within a run
  try {
    __uniqIndexByScope =
      __domSharedCache.uniqIndexByScope instanceof WeakMap
        ? __domSharedCache.uniqIndexByScope
        : (__domSharedCache.uniqIndexByScope = new WeakMap());
  } catch {
    __uniqIndexByScope = null;
  }

  // Shadow root discovery cache (per root) within a run. Without excludes it
  // is one WeakMap; with them, one per effective exclude list (and per
  // keepExcluded), since the roots under excluded hosts are left out.
  try {
    __shadowRootsByRoot =
      __domSharedCache.shadowRootsByRoot instanceof WeakMap
        ? __domSharedCache.shadowRootsByRoot
        : (__domSharedCache.shadowRootsByRoot = new WeakMap());
    __shadowRootsByOpts =
      __domSharedCache.shadowRootsByOpts instanceof Map
        ? __domSharedCache.shadowRootsByOpts
        : (__domSharedCache.shadowRootsByOpts = new Map());
  } catch {
    __shadowRootsByRoot = null;
    __shadowRootsByOpts = null;
  }

  function __getShadowRootsCache(keepExcluded) {
    if (!__getEffectiveExcludeSelectors().length || keepExcluded) return __shadowRootsByRoot;
    if (!__shadowRootsByOpts) return null;
    try {
      const key = __getSelectorOptsKey();
      let wm = __shadowRootsByOpts.get(key);
      if (!(wm instanceof WeakMap)) {
        wm = new WeakMap();
        __shadowRootsByOpts.set(key, wm);
      }
      return wm;
    } catch {
      return null;
    }
  }

  // -------------------------------------------------------------------------
  // Additional per-run caches (eligibility / focusability / labeling)
  // -------------------------------------------------------------------------
  let __ancestorsIncludingSelfCache = null;
  let __eligibilityAccCache = null;
  let __eligibilityDomCacheByMode = null; // Map<string, WeakMap<Element, Result>>
  let __focusabilityCache = null;
  let __visibilityHintsCache = null; // WeakMap<Element, {hints:Array<string>, metrics:object}>
  let __computedStyleCacheByScope = null; // WeakMap<object, WeakMap<Element, CSSStyleDeclaration|object>>
  let __openModalDialogsByDoc = null; // WeakMap<Document, Array<Element>>
  let __ancestorBlockerAccByScope = null; // WeakMap<object, WeakMap<Element, {struct:string|null, css:string|null}>>
  let __ancestorBlockerDomByScope = null; // WeakMap<object, WeakMap<Element, {struct, css, cssKnown, visibility, contentVisHidden, opacity}>>
  let __ancestorBlockerDomStructFinalByScope = null; // WeakMap<object, WeakMap<Element, string|null>> (final structural blocker per element per scope)
  let __labelAssociationCache = null;
  let __labelMethodCache = null;
  let __labelElementsByForIdIndexByDoc = null; // WeakMap<Document|ShadowRoot, Map<string, Element[]>> (label[for] by id -> real elements, see getAssociatedLabelElements)
  let __firstLabelableByLabel = null; // WeakMap<Element, Element|null> (a <label>'s first labelable descendant, see firstLabelableIn)
  // Map<string, WeakMap<Element, Info>>. Only names computed at
  // __nameComputationDepth 0 are stored: a name computed deeper is the value
  // that traversal saw, not the element's own. Resolving an aria-labelledby
  // that points back at an ancestor re-enters the element, the cycle guard
  // returns '' for that inner visit, and caching it would hand '' to whoever
  // asked next -- so which rule ran first decided the answer.
  let __accessibleNameCacheByKey = null;
  let __accessibleDescCacheByKey = null; // Map<string, WeakMap<Element, Info>>
  // Map<string, WeakMap<Element, {text, touched}>>: the text an
  // aria-labelledby or aria-describedby target gives, per computation
  // options (see readIdRefTargetText).
  let __idRefTargetTextCacheByKey = null;

  try {
    __ancestorsIncludingSelfCache =
      __domSharedCache.ancestorsIncludingSelfCache instanceof WeakMap
        ? __domSharedCache.ancestorsIncludingSelfCache
        : (__domSharedCache.ancestorsIncludingSelfCache = new WeakMap());
  } catch {
    __ancestorsIncludingSelfCache = null;
  }

  try {
    __eligibilityAccCache =
      __domSharedCache.eligibilityAccCache instanceof WeakMap
        ? __domSharedCache.eligibilityAccCache
        : (__domSharedCache.eligibilityAccCache = new WeakMap());
  } catch {
    __eligibilityAccCache = null;
  }

  try {
    __eligibilityDomCacheByMode =
      __domSharedCache.eligibilityDomCacheByMode instanceof Map
        ? __domSharedCache.eligibilityDomCacheByMode
        : (__domSharedCache.eligibilityDomCacheByMode = new Map());
  } catch {
    __eligibilityDomCacheByMode = null;
  }

  try {
    __focusabilityCache =
      __domSharedCache.focusabilityCache instanceof WeakMap
        ? __domSharedCache.focusabilityCache
        : (__domSharedCache.focusabilityCache = new WeakMap());
  } catch {
    __focusabilityCache = null;
  }

  try {
    __visibilityHintsCache =
      __domSharedCache.visibilityHintsCache instanceof WeakMap
        ? __domSharedCache.visibilityHintsCache
        : (__domSharedCache.visibilityHintsCache = new WeakMap());
  } catch {
    __visibilityHintsCache = null;
  }

  try {
    __computedStyleCacheByScope =
      __domSharedCache.computedStyleCacheByScope instanceof WeakMap
        ? __domSharedCache.computedStyleCacheByScope
        : (__domSharedCache.computedStyleCacheByScope = new WeakMap());
  } catch {
    __computedStyleCacheByScope = null;
  }

  try {
    __openModalDialogsByDoc =
      __domSharedCache.openModalDialogsByDoc instanceof WeakMap
        ? __domSharedCache.openModalDialogsByDoc
        : (__domSharedCache.openModalDialogsByDoc = new WeakMap());
  } catch {
    __openModalDialogsByDoc = null;
  }

  try {
    __ancestorBlockerAccByScope =
      __domSharedCache.ancestorBlockerAccByScope instanceof WeakMap
        ? __domSharedCache.ancestorBlockerAccByScope
        : (__domSharedCache.ancestorBlockerAccByScope = new WeakMap());
  } catch {
    __ancestorBlockerAccByScope = null;
  }

  try {
    __ancestorBlockerDomByScope =
      __domSharedCache.ancestorBlockerDomByScope instanceof WeakMap
        ? __domSharedCache.ancestorBlockerDomByScope
        : (__domSharedCache.ancestorBlockerDomByScope = new WeakMap());
  } catch {
    __ancestorBlockerDomByScope = null;
  }

  try {
    __ancestorBlockerDomStructFinalByScope =
      __domSharedCache.ancestorBlockerDomStructFinalByScope instanceof WeakMap
        ? __domSharedCache.ancestorBlockerDomStructFinalByScope
        : (__domSharedCache.ancestorBlockerDomStructFinalByScope = new WeakMap());
  } catch {
    __ancestorBlockerDomStructFinalByScope = null;
  }

  try {
    __labelAssociationCache =
      __domSharedCache.labelAssociationCache instanceof WeakMap
        ? __domSharedCache.labelAssociationCache
        : (__domSharedCache.labelAssociationCache = new WeakMap());
  } catch {
    __labelAssociationCache = null;
  }

  try {
    __labelMethodCache =
      __domSharedCache.labelMethodCache instanceof WeakMap
        ? __domSharedCache.labelMethodCache
        : (__domSharedCache.labelMethodCache = new WeakMap());
  } catch {
    __labelMethodCache = null;
  }

  try {
    __labelElementsByForIdIndexByDoc =
      __domSharedCache.labelElementsByForIdIndexByDoc instanceof WeakMap
        ? __domSharedCache.labelElementsByForIdIndexByDoc
        : (__domSharedCache.labelElementsByForIdIndexByDoc = new WeakMap());
  } catch {
    __labelElementsByForIdIndexByDoc = null;
  }

  try {
    __firstLabelableByLabel =
      __domSharedCache.firstLabelableByLabel instanceof WeakMap
        ? __domSharedCache.firstLabelableByLabel
        : (__domSharedCache.firstLabelableByLabel = new WeakMap());
  } catch {
    __firstLabelableByLabel = null;
  }

  try {
    __accessibleNameCacheByKey =
      __domSharedCache.accessibleNameCacheByKey instanceof Map
        ? __domSharedCache.accessibleNameCacheByKey
        : (__domSharedCache.accessibleNameCacheByKey = new Map());
  } catch {
    __accessibleNameCacheByKey = null;
  }

  try {
    __accessibleDescCacheByKey =
      __domSharedCache.accessibleDescCacheByKey instanceof Map
        ? __domSharedCache.accessibleDescCacheByKey
        : (__domSharedCache.accessibleDescCacheByKey = new Map());
  } catch {
    __accessibleDescCacheByKey = null;
  }

  try {
    __idRefTargetTextCacheByKey =
      __domSharedCache.idRefTargetTextCacheByKey instanceof Map
        ? __domSharedCache.idRefTargetTextCacheByKey
        : (__domSharedCache.idRefTargetTextCacheByKey = new Map());
  } catch {
    __idRefTargetTextCacheByKey = null;
  }

  function __getScopeObj() {
    // Purely a cache-partition key -- doesn't need to BE a real scan
    // scope, just a value that's stable for this run and distinct across
    // runs with a different root set. `roots` itself (the array) is a
    // stable reference for the whole run when there's more than one.
    if (roots.length === 1) return roots[0];
    if (roots.length > 1) return roots;
    return document && typeof document === 'object' ? document : null;
  }

  // Real `<label for="...">` element references for one `for` value in the
  // tree `root` (a document or a shadow root: a label labels a control in its
  // own tree only), built via a single `root.querySelectorAll('label[for]')`
  // pass and cached per tree for the whole run, for callers that need the
  // actual label element (to compute its accessible name, or to check
  // whether it contributes one), not just whether one exists.
  // HTML compares the for attribute with the id exactly: for=" x" labels
  // no id="x".
  function __getLabelElementsForId(id, root) {
    const key = id == null ? '' : String(id);
    const tree = root || document;
    if (!key || !tree || !dom.get(tree, 'querySelectorAll')) return [];

    function buildIndex() {
      const byId = new Map();
      try {
        for (const label of dom.querySelectorAll(tree, 'label[for]')) {
          const forVal = String(dom.getAttribute(label, 'for') || '');
          if (!forVal) continue;
          const bucket = byId.get(forVal);
          if (bucket) bucket.push(label);
          else byId.set(forVal, [label]);
        }
      } catch {}
      return byId;
    }

    if (!__labelElementsByForIdIndexByDoc) return buildIndex().get(key) || [];

    let byId = __labelElementsByForIdIndexByDoc.get(tree);
    if (!(byId instanceof Map)) {
      byId = buildIndex();
      __labelElementsByForIdIndexByDoc.set(tree, byId);
    }
    return byId.get(key) || [];
  }

  // Tags the HTML label-association algorithm recognizes as "labelable"
  // (https://html.spec.whatwg.org/#category-label), used only to find a
  // wrapping <label>'s FIRST such descendant -- the one it is actually
  // associated with when it carries no `for` attribute.
  const LABELABLE_SELECTOR =
    'input:not([type="hidden"]), select, textarea, button, meter, output, progress';

  // HTML's labelable elements also include form-associated custom elements:
  // an autonomous custom element whose class sets `static formAssociated =
  // true`. No selector finds them, so the page's custom element registry
  // is asked, for elements with a hyphen in their name only.
  function isFormAssociatedCustom(el) {
    try {
      const name = String(dom.localName(el) || '');
      if (name.indexOf('-') === -1) return false;
      const doc = dom.ownerDocument(el);
      const win = doc && dom.defaultView(doc);
      // Asked once per name and scan, as the internals lookup asks.
      const ctor = __customElementDefinition(win, lower(name));
      return !!(ctor && ctor.formAssociated === true);
    } catch {
      return false;
    }
  }
  function isLabelableElement(el) {
    try {
      if (!el || !dom.get(el, 'matches')) return false;
      return dom.matches(el, LABELABLE_SELECTOR) || isFormAssociatedCustom(el);
    } catch {
      return false;
    }
  }
  // A label's first labelable descendant, in tree order. Found once per
  // label and scan: the contrast scan asks for each text node in a label
  // (whether its label's control is disabled), and a walk of the label each
  // time made a label holding many text nodes cost their number squared
  // (round 9, R9-7).
  function firstLabelableIn(label) {
    if (__firstLabelableByLabel && __firstLabelableByLabel.has(label))
      return __firstLabelableByLabel.get(label);
    const found = findFirstLabelableIn(label);
    if (__firstLabelableByLabel) __firstLabelableByLabel.set(label, found);
    return found;
  }
  function findFirstLabelableIn(label) {
    try {
      const plain = dom.querySelector(label, LABELABLE_SELECTOR);
      // A custom element may come before it: look for one only if the label
      // holds any element with a hyphen in its name.
      const walker = dom.createTreeWalker(dom.ownerDocument(label), label, 1);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (n === plain) return plain;
        if (String(dom.localName(n) || '').indexOf('-') !== -1 && isFormAssociatedCustom(n))
          return n;
      }
      return plain;
    } catch {
      return null;
    }
  }

  // Real `<label>` elements associated with `el`, replicating the native
  // `.labels` API's result (a `<label for="id">` pointing at `el`, plus a
  // wrapping `<label>` with no `for` attribute whose first labelable
  // descendant is `el`) without ever calling `.labels`/`label.control`.
  //
  // Why not just call `.labels`: it's spec-correct, but in this engine's
  // supported Node/jsdom runtime (see tests/node-runtime-parity.test.js),
  // jsdom implements it as a live query that walks the WHOLE document on
  // every access, and for every `<label for>` it passes during that walk,
  // resolves `.control` -- itself ANOTHER whole-document walk to resolve
  // that id (jsdom's form-controls.js getLabelsForLabelable /
  // HTMLLabelElement-impl.js `get control`). Called once per labelable
  // element, that's an O(elements * document size) cost that used to
  // dominate whole engine runs on form-heavy pages -- a real browser
  // maintains an internal id index so `.labels` is cheap there, but jsdom
  // is a real, tested runtime for this engine, not just a benchmark
  // artifact. The `for`-index above (built once per document) plus a
  // bounded `closest('label')` walk answers the same question without it.
  function getAssociatedLabelElements(el) {
    const out = [];
    // A <label> -- wrapping or via `for` -- only ever associates with a
    // labelable element (LABELABLE_SELECTOR, same spec category). The
    // wrapping branch below already enforces this by construction
    // (`firstControl === el`, found via LABELABLE_SELECTOR); the `for`
    // branch doesn't derive it the same way, so it's checked directly here
    // instead. Verified against real Chromium and Firefox: a
    // `<label for="x">`/wrapping `<label>` around a non-labelable element
    // (e.g. a `<div role="combobox">`) produces no accessible name in
    // either browser's accessibility tree.
    if (!isLabelableElement(el)) return out;

    const id = trim(getAttr(el, 'id'));
    if (id) {
      // A `for` label labels the first element in its tree with that id
      // (HTML's labeled control), so a second element sharing the id has no
      // label from it; Chromium names only the first.
      const root = __idTreeOf(el);
      const forLabels = __getLabelElementsForId(id, root);
      for (const l of forLabels) {
        let target = el;
        try {
          if (root && typeof dom.get(root, 'getElementById') === 'function')
            target = dom.getElementById(root, id);
        } catch {}
        if (target === el) out.push(l);
      }
    }
    try {
      const wrap = dom.get(el, 'closest') ? dom.closest(el, 'label') : null;
      if (
        wrap &&
        isElement(wrap) &&
        !(dom.get(wrap, 'hasAttribute') && dom.hasAttribute(wrap, 'for')) &&
        out.indexOf(wrap) === -1
      ) {
        if (firstLabelableIn(wrap) === el) out.push(wrap);
      }
    } catch {}
    // Usually 0-1 elements; a second only shows up for genuinely unusual
    // markup (both a `for`-labelled AND a wrapping label on one control),
    // where the two lookups above aren't guaranteed to already be in
    // document order relative to each other.
    if (out.length > 1) {
      try {
        out.sort((a, b) => {
          const bits = dom.compareDocumentPosition(a, b);
          if (bits & 4) return -1;
          if (bits & 2) return 1;
          return 0;
        });
      } catch {}
    }
    return out;
  }

  // The control a <label> labels, as the native `label.control` returns it,
  // without that getter's whole-document walk in jsdom (see
  // getAssociatedLabelElements above): with a `for` attribute, the element
  // with that id when it is labelable; without one, the label's first
  // labelable descendant.
  function getLabelControl(label) {
    if (!isElement(label)) return null;
    try {
      if (dom.hasAttribute(label, 'for')) {
        const id = getAttr(label, 'for');
        if (!id) return null;
        const root = dom.get(label, 'getRootNode') ? dom.getRootNode(label) : null;
        const scope =
          root && typeof dom.get(root, 'getElementById') === 'function'
            ? root
            : dom.ownerDocument(label);
        const el = scope ? dom.getElementById(scope, id) : null;
        return isLabelableElement(el) ? el : null;
      }
      return firstLabelableIn(label);
    } catch {
      return null;
    }
  }

  function __getEligibilityAccCacheForScope() {
    const scopeObj = __getScopeObj();
    if (!scopeObj || !__domSharedCache) return null;
    try {
      const wmByScope =
        __domSharedCache.eligibilityAccCacheByScope instanceof WeakMap
          ? __domSharedCache.eligibilityAccCacheByScope
          : (__domSharedCache.eligibilityAccCacheByScope = new WeakMap());

      let perScope = wmByScope.get(scopeObj);
      if (!(perScope instanceof WeakMap)) {
        perScope = new WeakMap();
        wmByScope.set(scopeObj, perScope);
      }
      return perScope;
    } catch {
      return null;
    }
  }

  function __getEligibilityDomCacheForScope(modeKey) {
    const scopeObj = __getScopeObj();
    if (!scopeObj || !__domSharedCache) return null;
    try {
      const wmByScope =
        __domSharedCache.eligibilityDomCacheByScope instanceof WeakMap
          ? __domSharedCache.eligibilityDomCacheByScope
          : (__domSharedCache.eligibilityDomCacheByScope = new WeakMap());

      let perScopeMap = wmByScope.get(scopeObj);
      if (!(perScopeMap instanceof Map)) {
        perScopeMap = new Map();
        wmByScope.set(scopeObj, perScopeMap);
      }

      let perMode = perScopeMap.get(modeKey);
      if (!(perMode instanceof WeakMap)) {
        perMode = new WeakMap();
        perScopeMap.set(modeKey, perMode);
      }
      return perMode;
    } catch {
      return null;
    }
  }

  function __getAncestorBlockerAccCacheForScope() {
    const scopeObj = __getScopeObj();
    if (!scopeObj || !__ancestorBlockerAccByScope) return null;
    try {
      let perScope = __ancestorBlockerAccByScope.get(scopeObj);
      if (!(perScope instanceof WeakMap)) {
        perScope = new WeakMap();
        __ancestorBlockerAccByScope.set(scopeObj, perScope);
      }
      return perScope;
    } catch {
      return null;
    }
  }

  function __getAncestorBlockerDomCacheForScope() {
    const scopeObj = __getScopeObj();
    if (!scopeObj || !__ancestorBlockerDomByScope) return null;
    try {
      let perScope = __ancestorBlockerDomByScope.get(scopeObj);
      if (!(perScope instanceof WeakMap)) {
        perScope = new WeakMap();
        __ancestorBlockerDomByScope.set(scopeObj, perScope);
      }
      return perScope;
    } catch {
      return null;
    }
  }

  function __getAncestorBlockerDomStructFinalCacheForScope() {
    const scopeObj = __getScopeObj();
    if (!scopeObj || !__ancestorBlockerDomStructFinalByScope) return null;
    try {
      let perScope = __ancestorBlockerDomStructFinalByScope.get(scopeObj);
      if (!(perScope instanceof WeakMap)) {
        perScope = new WeakMap();
        __ancestorBlockerDomStructFinalByScope.set(scopeObj, perScope);
      }
      return perScope;
    } catch {
      return null;
    }
  }

  function __getDomEligibilityModeKey(opts) {
    const mode =
      opts && opts.visibilityMode === 'styleAndGeometry' ? 'styleAndGeometry' : 'styleOnly';
    const disableGeometry = !!(opts && opts.disableGeometry === true);
    const ignoreOpacity = !!(opts && opts.ignoreOpacity === true);
    return mode + '|' + (disableGeometry ? 'dg1' : 'dg0') + '|' + (ignoreOpacity ? 'io1' : 'io0');
  }

  function __getNameOptsKey(opts) {
    // Only include options that affect this helper's output.
    const disallowContents = !!(opts && opts.disallowContents === true);
    const maxRefs = opts && opts.maxRefs != null ? Number(opts.maxRefs) | 0 : -1;
    // Inside an aria-labelledby traversal a nested aria-labelledby is not
    // followed, so a name worked out there is kept apart.
    const inRefs = !!(opts && opts.__inIdRefTraversal);
    return (disallowContents ? 'dc1' : 'dc0') + '|mr' + String(maxRefs) + (inRefs ? '|ir' : '');
  }

  function __getDescOptsKey(opts) {
    const allowTitle = !!(opts && opts.allowTitle === true);
    const maxRefs = opts && opts.maxRefs != null ? Number(opts.maxRefs) | 0 : -1;
    return (allowTitle ? 'at1' : 'at0') + '|mr' + String(maxRefs);
  }

  // Where an element sits among its element siblings: `index` from 0,
  // `ofType` from 1 among siblings with its tag, and `sameType`, how many
  // siblings share the tag. A selector or a structural path needs this for
  // every occurrence, and counting siblings each time made a rule that
  // reports thousands of siblings quadratic. A parent's children are indexed
  // once per run. The scan is synchronous, so only the engine changes the
  // DOM meanwhile, and only by inserting a style sheet first in <head> or a
  // probe last in <body>: a parent whose first or last element child has
  // changed since is indexed again.
  function __siblingInfo(node) {
    // The element's parent, or the shadow root it is a child of: a root's
    // own children are siblings as an element's are, and :nth-of-type
    // counts them so (RB5-9).
    let parent = node && dom.parentElement(node);
    if (!parent && node) {
      const up = dom.parentNode(node);
      if (up && dom.nodeType(up) === 11) parent = up;
    }
    if (!parent) return null;
    const tagOf = (el) => (dom.tagName(el) || '').toLowerCase();
    // CSS's :nth-of-type counts siblings of the same local name and
    // namespace, and a type selector matches the local name in any case for
    // HTML elements only. Where siblings that share a lowercased tag differ
    // in either (an HTML <a> beside an SVG <a>), the count here is not the
    // one CSS makes: `mixed` says so.
    const build = () => {
      const info = new Map();
      const tagCounts = new Map();
      const typeOf = new Map();
      const mixed = new Set();
      let index = 0;
      for (let c = dom.firstElementChild(parent); c; c = dom.nextElementSibling(c)) {
        const tag = tagOf(c);
        const type = (dom.namespaceURI(c) || '') + ' ' + (dom.localName(c) || '');
        if (!typeOf.has(tag)) typeOf.set(tag, type);
        else if (typeOf.get(tag) !== type) mixed.add(tag);
        const ofType = (tagCounts.get(tag) || 0) + 1;
        tagCounts.set(tag, ofType);
        info.set(c, { index: index++, ofType, tag });
      }
      return {
        first: dom.firstElementChild(parent),
        last: dom.lastElementChild(parent),
        info,
        tagCounts,
        mixed
      };
    };
    let entry = null;
    try {
      entry = __siblingIndexCache ? __siblingIndexCache.get(parent) : null;
    } catch {}
    if (
      !entry ||
      entry.first !== dom.firstElementChild(parent) ||
      entry.last !== dom.lastElementChild(parent) ||
      !entry.info.has(node)
    ) {
      entry = build();
      try {
        if (__siblingIndexCache) __siblingIndexCache.set(parent, entry);
      } catch {}
    }
    const own = entry.info.get(node);
    if (!own) return null;
    return {
      index: own.index,
      ofType: own.ofType,
      sameType: entry.tagCounts.get(own.tag) || 1,
      mixed: entry.mixed.has(own.tag)
    };
  }

  function getOuterHtmlSnippet(el) {
    if (!el || typeof el !== 'object') return '';
    try {
      if (__outerHtmlCache && __outerHtmlCache.has(el)) {
        __perfInc('outerHtml.hit');
        return __outerHtmlCache.get(el) || '';
      }
    } catch {}

    __perfInc('outerHtml.miss');

    let out;
    try {
      // <html>, <head> and <body> hold the whole page, so their markup
      // changes with any edit anywhere, and the snippet is part of a
      // finding's identity (baselines, SARIF). What a page-level finding is
      // about is the element itself: its start tag.
      const name = String(dom.localName(el) || '').toLowerCase();
      const isPage =
        (name === 'html' || name === 'head' || name === 'body') &&
        dom.ownerDocument(el) &&
        dom.parentNode(el) &&
        (el === dom.documentElement(dom.ownerDocument(el)) ||
          dom.parentNode(el) === dom.documentElement(dom.ownerDocument(el)));
      let html;
      if (isPage) {
        const shallow = dom.outerHTML(dom.cloneNode(el, false)) || '';
        const end = shallow.lastIndexOf('</');
        html = end > 0 ? shallow.slice(0, end) : shallow;
      } else {
        html = dom.outerHTML(el) || '';
      }
      if (html.length > 2000) {
        // Cut at a code point: a cut between the two halves of a surrogate
        // pair (an emoji) would leave half a character.
        const code = html.charCodeAt(1999);
        const end = code >= 0xd800 && code <= 0xdbff ? 1999 : 2000;
        out = html.slice(0, end) + '…';
      } else out = html;
    } catch {
      out = '';
    }

    try {
      if (__outerHtmlCache && el && typeof el === 'object') __outerHtmlCache.set(el, out);
    } catch {}
    return out;
  }

  // --- Accessibility-tree eligibility (ordered checks) ---
  // A closed popover is display:none by HTML's UA style sheet
  // ([popover]:not(:popover-open)), and a browser's computed display says
  // so. jsdom ships that rule but no popover support, and its selector
  // matcher reads :popover-open inconsistently, so a closed popover's
  // computed display depended on which element was styled first, and with
  // it the verdict on everything inside. Where the DOM has no showPopover, no
  // popover can be open, so it is hidden; in a browser computed display is
  // trusted, which also keeps a popover the author's CSS shows.
  function isClosedPopoverWithoutSupport(el) {
    try {
      if (!dom.hasAttribute(el, 'popover')) return false;
      if (dom.namespaceURI(el) !== 'http://www.w3.org/1999/xhtml') return false;
      if (typeof dom.get(el, 'showPopover') === 'function') return false;
      return !(dom.localName(el) === 'dialog' && dom.hasAttribute(el, 'open'));
    } catch {
      return false;
    }
  }

  function isAccTreeEligible(node) {
    // Cache is per-scope (root/document) to avoid cross-run leakage.
    const __accCache = __getEligibilityAccCacheForScope();
    const __ancBlockCache = __getAncestorBlockerAccCacheForScope();

    if (!isElement(node)) {
      return { eligible: false, reasons: ['notElement'] };
    }

    try {
      if (__accCache && node && typeof node === 'object' && __accCache.has(node)) {
        const c = __accCache.get(node);
        if (c && typeof c === 'object') {
          return {
            eligible: !!c.eligible,
            reasons: Array.isArray(c.reasons) ? c.reasons.slice(0) : []
          };
        }
      }
    } catch {}

    const reasons = [];
    let provisional = false;

    function __cacheAndReturn(res) {
      const out = {
        eligible: !!(res && res.eligible),
        reasons: res && Array.isArray(res.reasons) ? res.reasons.slice(0) : []
      };
      try {
        if (!provisional && __accCache && node && typeof node === 'object') {
          __accCache.set(node, { eligible: out.eligible, reasons: out.reasons.slice(0) });
        }
      } catch {}
      return out;
    }

    // The walks below stop at an ancestor marked clear: neither it nor
    // anything above it hides its content or is aria-hidden.
    const chain = ancestorsIncludingSelf(node);
    let end = chain.length;
    if (__ancBlockCache) {
      for (let i = 1; i < chain.length; i++) {
        const known = __ancBlockCache.get(chain[i]);
        if (known && known.clear === true) {
          end = i;
          break;
        }
      }
    }
    const __tag0 = (dom.tagName(node) || '').toLowerCase();
    const __isAreaNode = __tag0 === 'area';
    const __ownMapEl = __isAreaNode ? getClosestMap(node) : null;

    // 1) HTML/DOM hiding
    for (let i = 0; i < end; i++) {
      const a = chain[i];
      if (!isElement(a)) continue;

      // Ancestor structural blockers are scope-cached (per run) to avoid repeated checks.
      let struct = null;
      try {
        if (__ancBlockCache && __ancBlockCache.has(a)) {
          __perfInc('ancestorBlockerAcc.struct.hit');
          const cached = __ancBlockCache.get(a);
          struct = cached && cached.struct ? String(cached.struct) : null;
        } else {
          __perfInc('ancestorBlockerAcc.struct.miss');
          const tn = (dom.tagName(a) || '').toLowerCase();
          if (hasEffectiveHiddenAttr(a)) struct = 'hiddenAttr';
          else if (tn === 'template') struct = 'templateContent';
          else if (
            tn === 'script' ||
            tn === 'style' ||
            tn === 'meta' ||
            tn === 'link' ||
            tn === 'noscript'
          )
            struct = 'nonRenderedElement';
          else if (tn === 'input') {
            const t =
              (dom.get(a, 'getAttribute') && (dom.getAttribute(a, 'type') || '').toLowerCase()) ||
              '';
            if (t === 'hidden') struct = 'inputHidden';
          }
          try {
            try {
              if (__ancBlockCache) {
                const prev = __ancBlockCache.has(a) ? __ancBlockCache.get(a) || null : null;
                __ancBlockCache.set(a, {
                  struct,
                  css: prev && prev.css ? prev.css : null,
                  cssKnown: prev && prev.cssKnown === true ? true : false
                });
              }
            } catch {
              __perfInc('ancestorBlockerAcc.struct.nocache');
            }
          } catch {
            __perfInc('ancestorBlockerAcc.struct.nocache');
          }
        }
      } catch {
        /* ignore */
      }

      // `hidden="until-found"` is a distinct state from a plain `hidden`
      // attribute (HTML spec: the UA stylesheet applies `content-
      // visibility: hidden` for `until-found`, vs. `display: none` for any
      // other value/bare `hidden`). content-visibility:hidden hides an
      // element's DESCENDANTS from rendering, not the element itself. The
      // `struct` lookup above is cached per-element and shared across every
      // node that walks through `a` as an ancestor, where "this ancestor
      // hides its descendants" is the right answer for `until-found`; this
      // self-only override corrects it for the case where `a` IS `node`
      // itself, without touching the cached value descendants rely on.
      // Without it, an `until-found` panel would be excluded even from
      // rules checking its own attributes.
      if (struct === 'hiddenAttr' && a === node) {
        const hiddenVal = String(
          (dom.get(a, 'getAttribute') && dom.getAttribute(a, 'hidden')) || ''
        )
          .trim()
          .toLowerCase();
        if (hiddenVal === 'until-found') struct = null;
      }

      // Same non-rendered-element reasoning as hasBlockingInert: a plain
      // `hidden` on the area or its map doesn't remove it from the tab
      // order either (verified alongside inert, Chromium and Firefox).
      if (struct === 'hiddenAttr' && __isAreaNode && (a === node || a === __ownMapEl)) {
        struct = null;
      }

      if (struct) return __cacheAndReturn({ eligible: false, reasons: [struct] });
    }
    if (inClosedDetailsContent(node))
      return __cacheAndReturn({ eligible: false, reasons: ['detailsClosed'] });

    // 2) Inertness / modality
    if (hasBlockingInert(node)) {
      return __cacheAndReturn({ eligible: false, reasons: ['inert'] });
    }
    // An open modal dialog blocks the rest of the document (isModalInert).
    try {
      if (isModalInert(node)) return __cacheAndReturn({ eligible: false, reasons: ['modalInert'] });
    } catch {}

    // 3) CSS rendering suppression
    // display:none is NOT inherited: if ANY ancestor (or self) has
    // display:none, the whole subtree is unrendered no matter what a
    // descendant's own display is, so this must be resolved via an
    // ancestor walk that breaks on the first blocker found.
    for (let i = 0; i < end; i++) {
      const a = chain[i];
      if (!isElement(a)) continue;

      // <area> is a non-rendered element; some DOMs report display:none for it.
      // Don’t treat the *area itself* as ineligible based on computed style.
      if (a === node) {
        const tn = (dom.tagName(a) || '').toLowerCase();
        if (tn === 'area') continue;
      }

      // Same reasoning extends to its <map>: a used map's hotspot ignores
      // display:none on the <map> itself in a real browser (verified
      // alongside inert and hidden, Chromium and Firefox).
      if (__isAreaNode && __ownMapEl && a === __ownMapEl) continue;

      // Cache ancestor CSS blockers (display) per scope.
      let cssBlock = null;
      let cssKnown = false;
      try {
        if (__ancBlockCache && __ancBlockCache.has(a)) {
          const cached = __ancBlockCache.get(a);
          if (cached && cached.cssKnown === true) {
            __perfInc('ancestorBlockerAcc.css.hit');
            cssKnown = true;
            cssBlock = cached.css ? String(cached.css) : null;
          } else {
            __perfInc('ancestorBlockerAcc.css.miss');
          }
        } else {
          __perfInc('ancestorBlockerAcc.css.miss');
        }
      } catch {}

      if (!cssKnown) {
        const cs = computedStyle(a);
        if ((cs && cs.display === 'none') || isClosedPopoverWithoutSupport(a))
          cssBlock = 'displayNone';
        // content-visibility:hidden skips the element's contents the same
        // way display:none does -- they are not rendered, not exposed to
        // the accessibility tree, not focusable and not findable in the
        // page. It does not inherit, so a descendant's own computed value
        // stays "visible" and this walk is the only way to see it; that is
        // why visibility, which does inherit, is read off the node instead
        // (below) rather than resolved here.
        else if (contentVisibilityHidesContents(cs)) cssBlock = 'contentVisibilityHidden';
        else cssBlock = null;

        try {
          if (__ancBlockCache) {
            const prev = __ancBlockCache.has(a) ? __ancBlockCache.get(a) || null : null;
            __ancBlockCache.set(a, {
              struct: prev && prev.struct ? prev.struct : null,
              css: cssBlock || null,
              cssKnown: true
            });
          }
        } catch {
          __perfInc('ancestorBlockerAcc.css.nocache');
        }
      }

      // The element carrying content-visibility:hidden keeps its own box:
      // it still paints, still takes focus and is still in the
      // accessibility tree -- only its subtree is skipped. The cached value
      // above answers "does this ancestor hide its descendants", which is
      // what every other node walking through `a` needs, so the self case
      // is corrected on read instead, exactly as the hidden="until-found"
      // override does in the structural walk above.
      if (cssBlock === 'contentVisibilityHidden' && a === node) cssBlock = null;

      if (cssBlock) return __cacheAndReturn({ eligible: false, reasons: [cssBlock] });
    }

    // visibility IS inherited (and thus invertible): a descendant with an
    // explicit visibility:visible re-renders even under a
    // visibility:hidden ancestor. The fully resolved, post-inheritance
    // value is already reflected in the target node's own computed
    // style, so this is checked on `node` directly rather than by
    // walking ancestors (which would incorrectly treat visibility like
    // the non-inherited `display` property above).
    {
      const tn = (dom.tagName(node) || '').toLowerCase();
      if (tn !== 'area') {
        const cs = computedStyle(node);
        if (cs && (cs.visibility === 'hidden' || cs.visibility === 'collapse')) {
          return __cacheAndReturn({ eligible: false, reasons: ['visibilityHidden'] });
        }
      }
    }

    // 4) ARIA subtree hiding with exceptions with exceptions
    let ariaHidden = embeddedAriaHidden;
    for (let i = 0; i < end; i++) {
      const a = chain[i];
      if (!isElement(a)) continue;
      const v = dom.get(a, 'getAttribute') && dom.getAttribute(a, 'aria-hidden');
      if (v != null && String(v).trim().toLowerCase() === 'true') {
        ariaHidden = true;
        break;
      }
    }
    if (ariaHidden) {
      const cutsBefore = __idrefCuts;
      __idrefInProgress.add(node);
      let idref;
      try {
        idref = isReferencedByVisibleIdRef(node);
      } finally {
        __idrefInProgress.delete(node);
      }
      provisional = __idrefCuts !== cutsBefore && __idrefInProgress.size > 0;

      // IDREF exception stays
      if (idref)
        return __cacheAndReturn({ eligible: true, reasons: ['ariaHiddenOverriddenIdref'] });

      // Only *explicit* tabbable focus (tabindex >= 0) overrides aria-hidden by default.
      // Native focusability alone does not override aria-hidden EXCEPT for specific
      // mechanisms where the engine must still evaluate (e.g. <area> in a *used* map,
      // and <input type="image">).
      const ti = parseTabIndex(node);
      if (ti.has && ti.valid && ti.value >= 0) {
        return __cacheAndReturn({ eligible: true, reasons: ['ariaHiddenOverriddenTabbable'] });
      }

      // Programmatic focus (explicit tabindex < 0) does NOT override eligibility.
      if (ti.has && ti.valid && ti.value < 0) {
        return __cacheAndReturn({
          eligible: false,
          reasons: ['ariaHiddenProgrammaticFocusExcluded']
        });
      }

      // Exception: allow aria-hidden override for mechanisms where the engine must
      // still evaluate required labeling/alt checks. Keep this narrowly scoped.
      const tag = (dom.tagName(node) || '').toLowerCase();
      const type =
        tag === 'input'
          ? (dom.get(node, 'getAttribute') &&
              (dom.getAttribute(node, 'type') || '').toLowerCase()) ||
            ''
          : '';

      // Native form controls are tabbable by default (even without tabindex)
      // and are targeted by labeling checks.
      const isNativeFormControl =
        tag === 'select' || tag === 'textarea' || (tag === 'input' && type !== 'hidden'); // includes type=image

      // Other elements that are natively tabbable by default (no explicit
      // tabindex required): <button>, <summary>, and <a>/<area> with a
      // non-empty href. Real browsers keep these in the tab order
      // regardless of aria-hidden; this is exactly the "aria-hidden on a
      // focusable element" anti-pattern that aria-hidden-focus.js itself
      // detects as a violation, so the eligibility model must evaluate
      // these too rather than silently excluding them. getPlatformFocusability
      // (via isPlatformFocusable) already checks the href/disabled/inert
      // conditions correctly for each of these tags.
      const isOtherNativelyFocusable = tag === 'button' || tag === 'summary' || tag === 'a';

      if (tag === 'area' || isNativeFormControl || isOtherNativelyFocusable) {
        const f2 = getPlatformFocusability(node);
        if (f2 && f2.tabbable) {
          return __cacheAndReturn({ eligible: true, reasons: ['ariaHiddenOverriddenTabbable'] });
        }
      }

      return __cacheAndReturn({ eligible: false, reasons: ['ariaHidden'] });
    }

    if (__ancBlockCache && !chain.truncated) {
      for (let i = end - 1; i >= 0; i--) {
        if (!isElement(chain[i])) continue;
        const own = __ancBlockCache.get(chain[i]);
        if (!own || own.struct || own.css || own.cssKnown !== true) break;
        own.clear = true;
      }
    }

    // 5/6 handled implicitly; 7 already covered
    return __cacheAndReturn({ eligible: true, reasons });
  }

  function isDomVisibleEligible(node, _ctx, opts) {
    const reasons = [];
    const out = (visible, reasonsArr, metrics) => ({
      eligible: !!visible,
      reasons: reasonsArr.slice(0),
      metrics: metrics && typeof metrics === 'object' ? { ...metrics } : {}
    });

    if (!isElement(node)) return out(false, ['notElement'], {});

    const __modeKey = __getDomEligibilityModeKey(opts);
    const __domCache = __getEligibilityDomCacheForScope(__modeKey);

    const __ancBlockDomCache = __getAncestorBlockerDomCacheForScope();
    const __ancBlockStructFinalCache = __getAncestorBlockerDomStructFinalCacheForScope();

    try {
      if (__domCache && node && typeof node === 'object' && __domCache.has(node)) {
        const c = __domCache.get(node);
        if (c && typeof c === 'object') {
          return {
            eligible: !!c.eligible,
            reasons: Array.isArray(c.reasons) ? c.reasons.slice(0) : [],
            metrics: c.metrics && typeof c.metrics === 'object' ? { ...c.metrics } : {}
          };
        }
      }
    } catch {}

    function __cacheAndReturn(res) {
      const outRes = {
        eligible: !!(res && res.eligible),
        reasons: res && Array.isArray(res.reasons) ? res.reasons.slice(0) : [],
        metrics: res && res.metrics && typeof res.metrics === 'object' ? { ...res.metrics } : {}
      };
      try {
        if (__domCache && node && typeof node === 'object') {
          __domCache.set(node, {
            eligible: outRes.eligible,
            reasons: outRes.reasons.slice(0),
            metrics: { ...outRes.metrics }
          });
        }
      } catch {}
      return outRes;
    }

    // 1) HTML hiding
    // Final short-circuit: reuse structural blocker result for this node when already known.
    try {
      if (__ancBlockStructFinalCache && __ancBlockStructFinalCache.has(node)) {
        __perfInc('ancestorBlockerDom.structFinal.hit');
        const r = __ancBlockStructFinalCache.get(node);
        const rr = r != null && r !== '' ? String(r) : null;
        if (rr) return __cacheAndReturn(out(false, [rr], {}));
      } else {
        __perfInc('ancestorBlockerDom.structFinal.miss');
      }
    } catch {}

    const chain = ancestorsIncludingSelf(node);
    const __domStructSeen = [];
    for (const a of chain) {
      if (!isElement(a)) continue;

      __domStructSeen.push(a);

      // If an ancestor already has a final structural blocker cached,
      // short-circuit immediately (this is what the test expects).
      try {
        if (__ancBlockStructFinalCache && __ancBlockStructFinalCache.has(a)) {
          __perfInc('ancestorBlockerDom.structFinal.hit');
          const r = __ancBlockStructFinalCache.get(a);
          const rr = r != null && r !== '' ? String(r) : null;
          // An element whose own walk to the root met no structural
          // blocker: there is none further up either.
          if (!rr) break;
          if (rr) {
            // Propagate to nodes we've seen on this walk (including `node`)
            try {
              for (const s of __domStructSeen) {
                if (!__ancBlockStructFinalCache.has(s)) __ancBlockStructFinalCache.set(s, rr);
              }
            } catch {}
            return __cacheAndReturn(out(false, [rr], {}));
          }
        }
      } catch {}

      // Cached structural blockers (per scope) to short-circuit shared ancestor checks.
      let struct = null;
      try {
        if (__ancBlockDomCache && __ancBlockDomCache.has(a)) {
          __perfInc('ancestorBlockerDom.struct.hit');
          const cached = __ancBlockDomCache.get(a);
          struct = cached && cached.struct ? String(cached.struct) : null;
        } else {
          __perfInc('ancestorBlockerDom.struct.miss');
          const tn = (dom.tagName(a) || '').toLowerCase();
          if (hasEffectiveHiddenAttr(a)) struct = 'hiddenAttr';
          else if (tn === 'template') struct = 'templateContent';
          else if (
            tn === 'script' ||
            tn === 'style' ||
            tn === 'meta' ||
            tn === 'link' ||
            tn === 'noscript'
          )
            struct = 'nonRenderedElement';
          else if (tn === 'input') {
            const t =
              (dom.get(a, 'getAttribute') && (dom.getAttribute(a, 'type') || '').toLowerCase()) ||
              '';
            if (t === 'hidden') struct = 'inputHidden';
          }
          try {
            if (__ancBlockDomCache) {
              const prev = __ancBlockDomCache.has(a) ? __ancBlockDomCache.get(a) || null : null;
              __ancBlockDomCache.set(a, {
                struct,
                css: prev && prev.css ? prev.css : null,
                cssKnown: prev && prev.cssKnown === true ? true : false,
                visibility: prev && prev.visibility ? prev.visibility : null,
                contentVisHidden: prev && prev.contentVisHidden === true ? true : null,
                opacity: prev && typeof prev.opacity === 'number' ? prev.opacity : null
              });
            }
          } catch {
            __perfInc('ancestorBlockerDom.struct.nocache');
          }
        }
      } catch {}

      if (struct) {
        try {
          if (__ancBlockStructFinalCache) {
            for (const s of __domStructSeen) {
              if (!__ancBlockStructFinalCache.has(s)) __ancBlockStructFinalCache.set(s, struct);
            }
          }
        } catch {}
        return __cacheAndReturn(out(false, [struct], {}));
      }
    }

    try {
      if (__ancBlockStructFinalCache) {
        for (const s of __domStructSeen) {
          if (!__ancBlockStructFinalCache.has(s)) __ancBlockStructFinalCache.set(s, null);
        }
      }
    } catch {}

    // Closed <details> hides content visually
    if (inClosedDetailsContent(node)) return __cacheAndReturn(out(false, ['detailsClosed'], {}));

    const visibilityMode =
      opts && opts.visibilityMode === 'pointer'
        ? 'pointer'
        : opts && opts.visibilityMode === 'styleAndGeometry'
          ? 'styleAndGeometry'
          : 'styleOnly';

    // CSS visibility is inherited, so the target node's own computed
    // style already reflects the fully-resolved (post-inheritance)
    // value. Checked here, before the opacity accumulation walk below,
    // so an element that is BOTH opacity:0 AND visibility:hidden (a
    // common hover/JS-reveal dropdown pattern, confirmed on a real
    // site, Getty's global nav dropdowns) is correctly reported as
    // 'visibilityHidden' rather than only 'opacityZero'. Reporting only
    // 'opacityZero' matters because callers that treat
    // opacity:0 as "still in-scope" on purpose (e.g. aria-hidden-focus, which must
    // not exclude opacity-based hiding) would otherwise see no other
    // blocking reason and wrongly conclude the element is focusable,
    // even though visibility:hidden alone already removes it from the
    // tab order in real browsers.
    {
      const nodeCs = computedStyle(node);
      if (nodeCs && (nodeCs.visibility === 'hidden' || nodeCs.visibility === 'collapse')) {
        return __cacheAndReturn(
          out(false, ['visibilityHidden'], { visibility: nodeCs.visibility })
        );
      }
    }

    // 2) CSS visibility suppression + opacity chain
    //
    // Two passes over the SAME ancestor chain, kept separate on purpose:
    // display:none (and content-visibility:hidden) are
    // absolute, un-overridable blocks. There is no CSS mechanism for a
    // descendant to un-hide itself from a display:none ancestor, unlike
    // visibility:hidden (invertible) or opacity (never a hard block by
    // this function's own design, see callers like aria-hidden-focus
    // that keep opacity:0 in-scope on purpose). A single interleaved
    // loop returning on the FIRST blocking condition would let a closer
    // ancestor's opacity:0 short-circuit before a farther ancestor's
    // display:none is reached, hiding the stronger, unconditional block
    // behind the weaker, filterable one. So pass 1 checks every ancestor
    // for a hard structural CSS block first, with no early exit for
    // opacity; pass 2 (below) computes the accumulated opacity only once no
    // hard block was found anywhere in the chain.
    const __cssInfoByAncestor = new Map();

    // An <area> draws nothing of its own: it is a region of the image that
    // uses its map, and that image renders it. So its own display, which
    // HTML's default style sheet sets to none (jsdom follows it; Chromium
    // computes inline), and its <map>'s don't hide it, as in
    // isAccTreeEligible: in Chromium and Firefox a used map's region stays
    // on the page under display:none on the area or the map.
    const __isAreaNode = String(dom.localName(node) || '').toLowerCase() === 'area';
    const __ownMapEl = __isAreaNode ? getClosestMap(node) : null;

    for (const a of chain) {
      if (!isElement(a)) continue;
      if (__isAreaNode && (a === node || a === __ownMapEl)) continue;

      let cssBlock = null;
      let cssKnown = false;

      let cachedVisibility = null;
      let cachedContentVisHidden = null;
      let cachedOpacity = null;
      let cachedPointerEventsNone = null;
      let cachedPointerEventsKnown = false;
      let cs;

      try {
        if (__ancBlockDomCache && __ancBlockDomCache.has(a)) {
          const cached = __ancBlockDomCache.get(a);
          if (cached) {
            // cssKnown means "we already computed display/visibility/content-visibility once"
            if (cached.cssKnown === true) {
              __perfInc('ancestorBlockerDom.css.hit');
              cssKnown = true;
              cssBlock = cached.css ? String(cached.css) : null;
            } else {
              __perfInc('ancestorBlockerDom.css.miss');
            }

            cachedVisibility = cached.visibility != null ? String(cached.visibility) : null;
            cachedContentVisHidden = cached.contentVisHidden === true ? true : null;
            cachedOpacity =
              cached && typeof cached.opacity === 'number' && Number.isFinite(cached.opacity)
                ? cached.opacity
                : null;

            cachedPointerEventsNone = cached.pointerEventsNone === true ? true : null;
            cachedPointerEventsKnown = cached.pointerEventsKnown === true ? true : false;
          }
        } else {
          __perfInc('ancestorBlockerDom.css.miss');
        }
      } catch {}

      // Compute CSS blockers (and maybe opacity) only when needed
      if (!cssKnown && cachedContentVisHidden !== true) {
        cs = computedStyle(a);

        if ((cs && cs.display === 'none') || isClosedPopoverWithoutSupport(a))
          cssBlock = 'displayNone';
        else if (cs && (cs.visibility === 'hidden' || cs.visibility === 'collapse')) {
          cssBlock = 'visibilityHidden';
          cachedVisibility = cs.visibility;
        } else if (contentVisibilityHidesContents(cs)) {
          cssBlock = 'contentVisibilityHidden';
          cachedContentVisHidden = true;
        }

        // NEW: parse opacity once and cache it (even if cssBlock is null)
        if (cachedOpacity == null) {
          try {
            const raw = cs && cs.opacity != null ? String(cs.opacity).trim() : '';
            const parsed = Number.parseFloat(raw);
            if (Number.isFinite(parsed)) cachedOpacity = parsed;
          } catch {}
        }

        // Pointer reachability: pointer-events:none blocks hit-testing
        if (visibilityMode === 'pointer' && !cachedPointerEventsKnown) {
          try {
            const pe = cs && cs.pointerEvents != null ? String(cs.pointerEvents).trim() : '';
            cachedPointerEventsKnown = true;
            if (pe === 'none') cachedPointerEventsNone = true;
          } catch {}
        }

        try {
          if (__ancBlockDomCache) {
            const prev = __ancBlockDomCache.has(a) ? __ancBlockDomCache.get(a) || null : null;
            __ancBlockDomCache.set(a, {
              struct: prev && prev.struct ? prev.struct : null,
              css: cssBlock || null,
              cssKnown: true,
              visibility: cachedVisibility || (prev && prev.visibility ? prev.visibility : null),
              contentVisHidden:
                cachedContentVisHidden === true
                  ? true
                  : prev && prev.contentVisHidden === true
                    ? true
                    : null,
              opacity:
                cachedOpacity == null
                  ? prev && typeof prev.opacity === 'number'
                    ? prev.opacity
                    : null
                  : cachedOpacity,
              pointerEventsNone:
                cachedPointerEventsNone === true
                  ? true
                  : prev && prev.pointerEventsNone === true
                    ? true
                    : null,
              pointerEventsKnown:
                cachedPointerEventsKnown === true
                  ? true
                  : prev && prev.pointerEventsKnown === true
                    ? true
                    : false
            });
          }
        } catch {
          __perfInc('ancestorBlockerDom.css.nocache');
        }
      }

      __cssInfoByAncestor.set(a, {
        cssBlock,
        cachedOpacity,
        cachedPointerEventsNone,
        cachedPointerEventsKnown
      });

      if (cssBlock === 'displayNone') return __cacheAndReturn(out(false, ['displayNone'], {}));
      // NOTE: unlike display:none, CSS visibility is inherited and thus
      // invertible: a descendant with an explicit visibility:visible
      // re-renders even under a visibility:hidden ancestor. So an
      // ancestor's visibility:hidden must NOT short-circuit this walk;
      // the target node's own fully-resolved visibility is checked
      // once, after the loop (see below).
      if (cssBlock === 'contentVisibilityHidden') {
        return __cacheAndReturn(out(false, ['contentVisibilityHidden'], {}));
      }
    }

    let opacityProduct = 1;
    // Set once the walk has passed the nearest box in the top layer, which
    // is painted apart from its ancestors' opacity: a modal dialog inside a
    // wrapper at opacity 0 is drawn in full.
    let pastTopLayer = false;
    for (const a of chain) {
      if (!isElement(a)) continue;

      const info = __cssInfoByAncestor.get(a) || {};
      let cachedOpacity = info.cachedOpacity;
      let cachedPointerEventsNone = info.cachedPointerEventsNone;
      let cachedPointerEventsKnown = info.cachedPointerEventsKnown;
      let cs = null;

      if (visibilityMode === 'pointer') {
        // pointer-events:none prevents the element from receiving pointer interactions
        if (cachedPointerEventsKnown === true && cachedPointerEventsNone === true) {
          return __cacheAndReturn(out(false, ['pointerEventsNone'], {}));
        }

        if (cachedPointerEventsKnown !== true) {
          try {
            if (!cs) cs = computedStyle(a);
            const pe = cs && cs.pointerEvents != null ? String(cs.pointerEvents).trim() : '';
            cachedPointerEventsKnown = true;
            if (pe === 'none') cachedPointerEventsNone = true;

            // Write back pointer-events status without disturbing other fields
            try {
              if (__ancBlockDomCache) {
                const prev = __ancBlockDomCache.has(a) ? __ancBlockDomCache.get(a) || null : null;
                if (prev) {
                  __ancBlockDomCache.set(a, {
                    struct: prev.struct || null,
                    css: prev.css || null,
                    cssKnown: prev.cssKnown === true ? true : false,
                    visibility: prev.visibility || null,
                    contentVisHidden: prev.contentVisHidden === true ? true : null,
                    opacity: typeof prev.opacity === 'number' ? prev.opacity : null,
                    pointerEventsNone: cachedPointerEventsNone === true ? true : null,
                    pointerEventsKnown: cachedPointerEventsKnown === true ? true : false
                  });
                } else {
                  __ancBlockDomCache.set(a, {
                    struct: null,
                    css: null,
                    cssKnown: false,
                    visibility: null,
                    contentVisHidden: null,
                    opacity: null,
                    pointerEventsNone: cachedPointerEventsNone === true ? true : null,
                    pointerEventsKnown: cachedPointerEventsKnown === true ? true : false
                  });
                }
              }
            } catch {}
          } catch {}
        }

        if (cachedPointerEventsNone === true) {
          return __cacheAndReturn(out(false, ['pointerEventsNone'], {}));
        }
      }

      // If opacity isn't cached yet, compute once and write it back even when cssBlock was cached.
      // This prevents repeated computedStyle(a) calls across many isDomVisibleEligible() invocations.
      if (cachedOpacity == null) {
        try {
          if (!cs) cs = computedStyle(a);
          const raw = cs && cs.opacity != null ? String(cs.opacity).trim() : '';
          const parsed = Number.parseFloat(raw);
          if (Number.isFinite(parsed)) {
            cachedOpacity = parsed;

            // Write back to cache without disturbing other fields
            try {
              if (__ancBlockDomCache) {
                const prev = __ancBlockDomCache.has(a) ? __ancBlockDomCache.get(a) || null : null;
                if (prev) {
                  __ancBlockDomCache.set(a, {
                    struct: prev.struct || null,
                    css: prev.css || null,
                    visibility: prev.visibility || null,
                    contentVisHidden: prev.contentVisHidden === true ? true : null,
                    opacity: cachedOpacity,
                    pointerEventsNone: prev.pointerEventsNone === true ? true : null,
                    pointerEventsKnown: prev.pointerEventsKnown === true ? true : false
                  });
                } else {
                  // No prior cache entry for this ancestor and no hard
                  // structural block was found for it in pass 1 above
                  // (pass 1 would have returned early otherwise), so
                  // struct/css/visibility/contentVisHidden are all
                  // known-null here.
                  __ancBlockDomCache.set(a, {
                    struct: null,
                    css: null,
                    visibility: null,
                    contentVisHidden: null,
                    opacity: cachedOpacity,
                    pointerEventsNone: null,
                    pointerEventsKnown: false
                  });
                }
              }
            } catch {}
          }
        } catch {}
      }

      // opacity handling (visual)
      const op = cachedOpacity != null && !pastTopLayer ? cachedOpacity : 1;
      opacityProduct *= op;
      if (!pastTopLayer && paintsInTopLayer(a)) pastTopLayer = true;
      // Allow callers to ignore opacity-based invisibility (still focusable).
      const ignoreOpacity = !!(opts && opts.ignoreOpacity === true);

      if (!ignoreOpacity && visibilityMode !== 'pointer' && opacityProduct <= 0.0001) {
        return __cacheAndReturn(out(false, ['opacityZero'], { opacity: opacityProduct }));
      }
    }

    // 3) Layout/geometry (optional)
    const useGeometry =
      visibilityMode === 'pointer'
        ? !(opts && opts.disableGeometry === true)
        : visibilityMode === 'styleAndGeometry' && !(opts && opts.disableGeometry === true);

    if (useGeometry) {
      try {
        if (dom.get(node, 'getClientRects')) {
          const rects = dom.getClientRects(node);
          const rectCount = rects ? rects.length : 0;

          if (!rectCount) {
            // An element with display: contents (a slot, or a wrapper made
            // so) generates no box of its own, so it never has client rects,
            // but its text and children are drawn: it is visible where they
            // are.
            const drawn = __contentsDrawn(node);
            if (drawn) {
              return __cacheAndReturn(
                out(true, reasons, {
                  rectCount: drawn.rectCount,
                  width: drawn.width,
                  height: drawn.height,
                  opacity: opacityProduct
                })
              );
            }
            return __cacheAndReturn(out(false, ['noClientRects'], { rectCount: 0 }));
          }

          const r = dom.get(node, 'getBoundingClientRect') ? dom.getBoundingClientRect(node) : null;
          const w = r && Number.isFinite(r.width) ? r.width : 0;
          const h = r && Number.isFinite(r.height) ? r.height : 0;

          if (w <= 0 || h <= 0) {
            // A box of no width or height still draws what overflows it,
            // unless it clips its overflow on that axis: the text of
            // <div style="height:0"> is drawn below it.
            const axes = overflowClipAxes(node);
            const clipped = !!axes && ((w <= 0 && axes.x) || (h <= 0 && axes.y));
            const drawn = clipped ? null : __contentsDrawn(node, true);
            if (drawn) {
              return __cacheAndReturn(
                out(true, reasons, {
                  rectCount: drawn.rectCount,
                  width: drawn.width,
                  height: drawn.height,
                  opacity: opacityProduct
                })
              );
            }
            return __cacheAndReturn(out(false, ['zeroArea'], { rectCount, width: w, height: h }));
          }

          return __cacheAndReturn(
            out(true, reasons, {
              rectCount,
              width: w,
              height: h,
              opacity: opacityProduct
            })
          );
        }
      } catch {
        // ignore geometry failures; fall back to style-only eligibility
      }
    }

    return __cacheAndReturn(out(true, reasons, { opacity: opacityProduct }));
  }

  // For an element with display: contents, the rects its content is drawn
  // in, as { rectCount, width, height } of their union, or null when it has
  // another display or nothing of it is drawn.
  // What a box's content draws, as { rectCount, width, height }, or null:
  // for display: contents, or with anyBox for a box of no size whose
  // content overflows it.
  function __contentsDrawn(node, anyBox) {
    try {
      const cs = computedStyle(node);
      if (!cs || (!anyBox && trim(cs.display) !== 'contents')) return null;
      const range = dom.createRange(dom.ownerDocument(node));
      range.selectNodeContents(node);
      const all = dom.getClientRects(range);
      let count = 0;
      let left = Infinity;
      let top = Infinity;
      let right = -Infinity;
      let bottom = -Infinity;
      for (let i = 0; all && i < all.length; i++) {
        const r = all[i];
        if (!r || !(r.width > 0) || !(r.height > 0)) continue;
        count++;
        left = Math.min(left, r.left);
        top = Math.min(top, r.top);
        right = Math.max(right, r.right);
        bottom = Math.max(bottom, r.bottom);
      }
      if (!count) return null;
      return { rectCount: count, width: right - left, height: bottom - top };
    } catch {
      return null;
    }
  }

  function getEligibilityInfo(node, _ctx, opts) {
    const targetSet =
      opts && (opts.targetSet === 'acc' || opts.targetSet === 'dom') ? opts.targetSet : 'dom';
    const r =
      targetSet === 'dom' ? isDomVisibleEligible(node, _ctx, opts) : isAccTreeEligible(node);
    return {
      eligible: !!(r && r.eligible),
      reasons: r && Array.isArray(r.reasons) ? r.reasons.slice(0) : [],
      targetSet,
      accEligible: targetSet === 'acc' ? !!(r && r.eligible) : null
    };
  }

  // E) IDREF helpers
  // `from` is the element carrying the reference: the IDs resolve in its own
  // tree (see __idTreeOf). Without it they resolve in the document.
  function resolveIdRefs(idrefString, _ctx, opts, from) {
    const raw = trim(idrefString);
    if (!raw) return { refs: [], missing: [], flags: ['empty'] };

    // Normalize whitespace for stable cache keys
    const parts = raw.split(/\s+/).filter(Boolean);
    const normKey = parts.join(' ');

    // A shadow root (or another document) is its own tree, with its own cache.
    let tree = from ? __idTreeOf(from) : null;
    if (tree === document) tree = null;

    // Root-scoped cache map
    let cacheMap = null;
    const cacheByKey = tree ? __idRefCacheByTree : __idRefCacheByRoot;
    if (cacheByKey) {
      const scopeObj = tree || __getScopeObj();
      if (scopeObj) {
        try {
          cacheMap = cacheByKey.get(scopeObj) || null;
          if (!cacheMap) {
            cacheMap = new Map();
            cacheByKey.set(scopeObj, cacheMap);
          }
        } catch {
          cacheMap = null;
        }
      }
    }

    // Cached base result is *untruncated* (opts.maxRefs applied per call)
    if (cacheMap) {
      try {
        const cached = cacheMap.get(normKey);
        if (cached && cached.refs && cached.missing && cached.flags) {
          const baseRefs = Array.isArray(cached.refs) ? cached.refs.slice(0) : [];
          const baseMissing = Array.isArray(cached.missing) ? cached.missing.slice(0) : [];
          const baseFlags = Array.isArray(cached.flags) ? cached.flags.slice(0) : [];

          // Apply deterministic truncation if requested
          if (opts && opts.maxRefs && baseRefs.length > opts.maxRefs) {
            baseRefs.length = Math.max(0, Number(opts.maxRefs) | 0);
            baseFlags.push('truncated');
          }

          __perfInc('idref.resolve.hit');
          return { refs: baseRefs, missing: baseMissing, flags: baseFlags };
        }
      } catch {
        // cache read errors should never throw
      }
    }

    __perfInc(cacheMap ? 'idref.resolve.miss' : 'idref.resolve.nocache');
    // Compute base result
    const refs = [];
    const missing = [];
    const seen = new Set();

    for (const id of parts) {
      const key = trim(id);
      if (!key) continue;

      let el;
      if (tree) {
        try {
          el = dom.getElementById(tree, key);
        } catch {
          el = null;
        }
      } else {
        el = safeDocGetById(key);
        if (!el) el = safeRootQueryById(key);
      }

      if (!el || !isElement(el)) {
        missing.push(key);
        continue;
      }
      if (seen.has(el)) continue;
      seen.add(el);
      refs.push(el);
    }

    const flags = [];
    if (missing.length) flags.push('idref-missing');
    if (parts.length !== refs.length + missing.length) flags.push('deduped'); // indicates repeats

    // Store untruncated base result
    if (cacheMap) {
      try {
        cacheMap.set(normKey, {
          refs: refs.slice(0),
          missing: missing.slice(0),
          flags: flags.slice(0),
          partsLen: parts.length
        });
      } catch {
        // ignore cache write errors
      }
    }

    // Apply deterministic truncation per call
    if (opts && opts.maxRefs && refs.length > opts.maxRefs) {
      refs.length = Math.max(0, Number(opts.maxRefs) | 0);
      flags.push('truncated');
    }

    return { refs, missing, flags };
  }

  // Native "name is derived from value/alt" mechanisms, used when resolving
  // an IDREF *target*'s own text alternative (see computeIdRefTargetTextAlternative).
  function __getElementValueLikeName(el) {
    if (!isElement(el)) return '';
    const tag = (dom.tagName(el) || '').toLowerCase();

    if (tag === 'img' || tag === 'area') {
      const alt = getAttr(el, 'alt');
      if (alt != null) {
        const t = trim(alt);
        if (t) return t;
      }
      return '';
    }

    if (tag === 'input') {
      const type = lower(getAttr(el, 'type') || 'text');
      if (type === 'button' || type === 'submit' || type === 'reset' || type === 'image') {
        const v = getAttr(el, 'value');
        if (v != null) {
          // A value attribute is the label, even empty: the default label
          // is for a submit or reset button with none.
          return trim(v);
        }
        if (type === 'submit') return 'Submit';
        if (type === 'reset') return 'Reset';
      }
    }

    return '';
  }

  // accname 1.2 step 2C, an embedded control: inside the label of another
  // element (a <label>, an aria-labelledby target, or content a name is
  // computed from), a control speaks with its value, not its name: a
  // textbox its value, a combobox or listbox its chosen options, a range
  // its aria-valuetext, aria-valuenow or value; an ARIA textbox, or a
  // combobox that is neither a <select> nor an <input>, its content.
  // Returns null for a node that is not such a control. A password field gives one bullet per
  // character, as Chromium does, never the value itself.
  const __TEXTBOX_INPUT_TYPES = new Set(['', 'text', 'search', 'email', 'tel', 'url']);
  const __RANGE_ROLES = new Set(['slider', 'spinbutton', 'scrollbar', 'progressbar', 'meter']);
  function getEmbeddedControlText(node) {
    if (!isElement(node)) return null;
    const tag = lower(dom.tagName(node));
    const type = tag === 'input' ? lower(getAttr(node, 'type')) : '';
    const isSelect = tag === 'select';
    let nativeRole = '';
    if (tag === 'input') {
      if (__TEXTBOX_INPUT_TYPES.has(type) || type === 'password') nativeRole = 'textbox';
      else if (type === 'number') nativeRole = 'spinbutton';
      else if (type === 'range') nativeRole = 'slider';
    } else if (tag === 'textarea') nativeRole = 'textbox';
    else if (isSelect) {
      const size = selectSizeOf(node);
      nativeRole =
        dom.hasAttribute(node, 'multiple') || (size !== null && size > 1) ? 'listbox' : 'combobox';
    } else if (tag === 'progress') nativeRole = 'progressbar';
    else if (tag === 'meter') nativeRole = 'meter';
    const role = aria.getExplicitRole(node) || nativeRole;
    const valueOf = () => {
      try {
        const v = dom.get(node, 'value');
        return v == null ? '' : String(v);
      } catch {
        return '';
      }
    };
    const optionText = (opt) =>
      trim(getAttr(opt, 'label') || dom.textContent(opt) || '').replace(/\s+/g, ' ');
    const contentValueOf = (el) => {
      const info = getContentNameInfo(el, null);
      return info && info.present ? trim(info.value) : '';
    };

    if (role === 'textbox' || role === 'searchbox') {
      if (tag === 'textarea' || (tag === 'input' && nativeRole)) {
        return type === 'password' ? '\u2022'.repeat(valueOf().length) : trim(valueOf());
      }
      // An ARIA textbox's value is its content, as Chromium reads it.
      return contentValueOf(node);
    }
    if (role === 'combobox' || role === 'listbox') {
      if (isSelect) {
        const picked = [];
        for (const opt of [...dom.querySelectorAll(node, 'option')]) {
          let selected;
          try {
            selected = !!dom.get(opt, 'selected');
          } catch {
            selected = dom.hasAttribute(opt, 'selected');
          }
          if (selected) picked.push(optionText(opt));
        }
        return picked.filter(Boolean).join(' ');
      }
      if (tag === 'input') return trim(valueOf());
      if (role === 'listbox') {
        return [...dom.querySelectorAll(node, '[role~="option" i]')]
          .filter((o) => lower(getAttr(o, 'aria-selected')) === 'true')
          .map(optionText)
          .filter(Boolean)
          .join(' ');
      }
      // A combobox drawn with a <div> shows its value as its content.
      return contentValueOf(node);
    }
    if (__RANGE_ROLES.has(role)) {
      const valuetext = trim(getAttr(node, 'aria-valuetext'));
      if (valuetext) return valuetext;
      const valuenow = trim(getAttr(node, 'aria-valuenow'));
      if (valuenow) return valuenow;
      if (tag === 'input') return trim(valueOf());
      if (tag === 'progress' || tag === 'meter') return trim(getAttr(node, 'value'));
      return '';
    }
    return null;
  }

  // Recursively computes an IDREF-referenced node's own text alternative,
  // per the Accessible Name and Description Computation spec (resolving a
  // reference re-applies the name-computation algorithm to the target, it
  // does not just read raw textContent. See getContentNameInfo for why
  // raw textContent misses image alt text and other attribute-sourced
  // names on descendants). `visited` guards against cycles reachable via
  // direct aria-labelledby chains (e.g. two elements labelling each
  // other); `__nameComputationDepth` additionally bounds the combined
  // depth across this function and getContentNameInfo/
  // getAccessibleNameInfo, since a hop through a target's *content* (a
  // descendant with its own aria-labelledby) starts a fresh `visited` Set
  // and would otherwise defeat that per-call guard on a genuine cycle.
  function computeIdRefTargetTextAlternative(el, visited, _ctx, opts) {
    if (!isElement(el)) return '';
    if (__idRefTouched) __idRefTouched.add(el);
    if (visited.has(el)) return '';
    visited.add(el);
    if (__nameComputationDepth >= __NAME_COMPUTATION_MAX_DEPTH) return '';
    if (__namingInProgress.has(el)) return '';
    __namingInProgress.add(el);
    try {
      return computeIdRefTargetTextOf(el, visited, _ctx, opts);
    } finally {
      __namingInProgress.delete(el);
    }
  }

  // The text of a referenced target, kept for the run: fields that share
  // one aria-labelledby (a long label, a group's heading) or controls that
  // share one aria-describedby (a tooltip) worked out the target's text
  // again for each, which cost the target's size times their number.
  //
  // What a target gives depends on more than the element: on the options
  // (the cache is keyed by every one that is a plain value; options holding
  // an object, such as a node to skip, are not cached), and, through the
  // cycle guards, on what the traversal has already met. So a text is kept
  // and reused only at the top of a computation (no name being worked out
  // around it), with the elements its traversal met (`touched`): it is
  // reused only when the traversal's `visited` holds none of them, when the
  // computation would meet the same answers again, and those elements are
  // added to `visited` as the computation would have added them. The
  // caches are cleared at the start of every run (dom-runner.js), so a page
  // changed between scans is read again.
  let __idRefTouched = null; // Set<Element> the computation being kept meets
  function __idRefTargetOptsKey(opts) {
    if (!opts) return '';
    const parts = [];
    for (const k of Object.keys(opts).sort()) {
      if (k === '__idrefVisited') continue;
      const v = opts[k];
      if (v === undefined) continue;
      if ((v !== null && typeof v === 'object') || typeof v === 'function') return null;
      parts.push(k + '=' + typeof v + ':' + String(v));
    }
    return parts.join('|');
  }

  function readIdRefTargetText(el, visited, _ctx, opts) {
    const atTop =
      !!__idRefTargetTextCacheByKey &&
      __idRefTouched === null &&
      __nameComputationDepth === 0 &&
      __namingInProgress.size === 0 &&
      isElement(el);
    const key = atTop ? __idRefTargetOptsKey(opts) : null;
    if (key === null) return computeIdRefTargetTextAlternative(el, visited, _ctx, opts);
    let byEl = __idRefTargetTextCacheByKey.get(key);
    if (!(byEl instanceof WeakMap)) {
      byEl = new WeakMap();
      __idRefTargetTextCacheByKey.set(key, byEl);
    }
    const kept = byEl.get(el);
    if (kept) {
      if (kept.touched.some((n) => visited.has(n))) {
        return computeIdRefTargetTextAlternative(el, visited, _ctx, opts);
      }
      __perfInc('idRefTargetText.hit');
      for (const n of kept.touched) visited.add(n);
      return kept.text;
    }
    __perfInc('idRefTargetText.miss');
    const before = new Set(visited);
    const touched = new Set();
    __idRefTouched = touched;
    let text;
    try {
      text = computeIdRefTargetTextAlternative(el, visited, _ctx, opts);
    } finally {
      __idRefTouched = null;
    }
    if (![...touched].some((n) => before.has(n))) byEl.set(el, { text, touched: [...touched] });
    return text;
  }

  function computeIdRefTargetTextOf(el, visited, _ctx, opts) {
    // Establish opts.includeHidden exactly once per aria-labelledby/
    // aria-describedby traversal, from the top-level referenced target's
    // own hidden state, and never overwrite it on recursive calls, so the
    // whole referenced subtree (nested labelledby chains included) shares
    // one decision. See getContentNameInfo's collect() for what this
    // bypasses and why.
    let effOpts = opts;
    if (!opts || opts.includeHidden === undefined) {
      let hidden;
      try {
        const elig = isAccTreeEligible(el);
        // A target under aria-hidden="true" is eligible only because a
        // visible reference points at it: it is still hidden, so its whole
        // subtree counts (accname, LabelledBy traversal).
        hidden =
          !(elig && elig.eligible) ||
          (Array.isArray(elig.reasons) && elig.reasons.includes('ariaHiddenOverriddenIdref'));
      } catch {
        hidden = false;
      }
      effOpts = Object.assign({}, opts, { includeHidden: hidden });
    }

    // Share this call's own `visited` guard with getTextFromIdRefs/
    // getTextFromIdRefsIdrefEligible (both otherwise start a fresh Set of
    // their own), so the native-<label> lookup below can't re-enter a cycle
    // undetected: a label whose content contains a descendant
    // aria-labelledby'd back to the very control it labels (e.g.
    // <label id="lbl">Custom <span aria-labelledby="x">t</span>
    // label<input id="x"></label>) resolves that descendant back into this
    // function for the SAME `el`; without the shared guard it re-walks the
    // whole label, bounded only by the blunt depth counter.
    effOpts = Object.assign({}, effOpts, { __idrefVisited: visited, __inIdRefTraversal: true });

    // A <script> or <style> is never rendered, so it gives no text, as a
    // <template> gives none: Chromium names <a href="/" aria-labelledby="s">
    // </a><script id="s">…</script> "".
    {
      const tag = lower(dom.localName(el) || '');
      if (
        (tag === 'script' || tag === 'style') &&
        dom.namespaceURI(el) === 'http://www.w3.org/1999/xhtml'
      )
        return '';
    }

    __nameComputationDepth += 1;
    try {
      // A referenced node's own aria-labelledby is not followed: accname 1.2
      // step 2B applies only to a node not already part of an
      // aria-labelledby traversal, and every node here is. So a target named
      // by a further aria-labelledby gives its own text, and an element that
      // lists itself (`<a id="r" aria-labelledby="r t">Read more</a>`) gives
      // its content, as Chrome computes them.
      // A control referenced directly gives its value (accname 2C), ahead
      // of its own aria-label, as Chromium computes it.
      const embedded = getEmbeddedControlText(el);
      if (embedded !== null) return embedded;

      const ariaLabel = trim(getAttr(el, 'aria-label'));
      if (ariaLabel) return ariaLabel;

      // Native <label> association (getAssociatedLabelElements: a `for`-index
      // lookup plus a bounded closest('label') walk, not `.labels`/`.control`
      // -- see that function's header comment for why), same priority slot
      // (before value-like/content) as getAccessibleNameInfo's own
      // resolution of a standalone element. Without it, an aria-labelledby
      // target that is itself a labeled form control (e.g. an <input>
      // named only by a <label for>) would resolve to empty text.
      try {
        const labels = getAssociatedLabelsNameInfo(el, _ctx, effOpts);
        if (labels.present && labels.value) return labels.value;
      } catch {}

      const valueLike = __getElementValueLikeName(el);
      if (valueLike) return valueLike;

      const contentInfo = getContentNameInfo(el, _ctx, effOpts);
      if (contentInfo && contentInfo.present && contentInfo.value) return contentInfo.value;

      const title = trim(getAttr(el, 'title'));
      if (title) return title;

      return '';
    } finally {
      __nameComputationDepth -= 1;
    }
  }

  function getTextFromIdRefs(idrefString, _ctx, opts, from) {
    return getTextFromRefs(
      withRepeatedRefs(resolveIdRefs(idrefString, _ctx, opts, from), idrefString),
      _ctx,
      opts
    );
  }

  // The text a list of elements gives when referenced, as getTextFromIdRefs
  // gives that of the elements ids name: for a reference held as an element
  // (set from script, so with no id to name it by).
  function getTextFromElements(els, _ctx, opts) {
    const refs = (Array.isArray(els) ? els : []).filter(isElement);
    return getTextFromRefs({ refs, missing: [], flags: [] }, _ctx, opts);
  }

  // resolveIdRefs lists each referenced element once (callers count them);
  // a name lists them as the attribute does, repeats included, so a text
  // computation reads aria-labelledby="x x" as x twice (accname 2B).
  function withRepeatedRefs(r, idrefString) {
    if (!r || !r.refs || !r.refs.length || r.flags.indexOf('deduped') === -1) return r;
    const byId = new Map();
    for (const el of r.refs) {
      const id = trim(dom.get(el, 'getAttribute') && dom.getAttribute(el, 'id'));
      if (id && !byId.has(id)) byId.set(id, el);
    }
    const refs = [];
    for (const id of trim(idrefString).split(/\s+/)) {
      if (byId.has(id)) refs.push(byId.get(id));
    }
    return Object.assign({}, r, { refs, distinctCount: r.refs.length });
  }

  function getTextFromRefs(r, _ctx, opts) {
    if (opts && opts.maxRefs && r.refs.length > opts.maxRefs) {
      r = {
        refs: r.refs.slice(0, Math.max(0, Number(opts.maxRefs) | 0)),
        missing: r.missing,
        flags: r.flags.concat('truncated')
      };
    }
    const texts = [];
    // Reuse an in-flight cycle guard when one was threaded in via
    // opts.__idrefVisited (see computeIdRefTargetTextAlternative's own
    // comment on why this matters) rather than always starting fresh --
    // a fresh Set here can't see a target already being resolved higher
    // up the SAME chain, letting a cycle slip past this function's own
    // guard undetected.
    const visited = opts && opts.__idrefVisited instanceof Set ? opts.__idrefVisited : new Set();
    // An id listed twice in one attribute is read twice (accname 2B: "for
    // each IDREF ... append"), as browsers do: aria-labelledby="x x" with x
    // "Phone" names "Phone Phone". `visited` would answer the second with
    // nothing, so this list's own results are reused instead; references
    // reached through content still go through the cycle guard.
    const readHere = new Map();
    for (const el of r.refs) {
      try {
        const t = readHere.has(el)
          ? readHere.get(el)
          : readIdRefTargetText(el, visited, _ctx, opts);
        readHere.set(el, t);
        if (t) texts.push(t);
      } catch {}
    }
    const text = trim(texts.join(' '));
    const flags = r.flags.slice(0);
    if (!text && r.refs.length) flags.push('resolved-empty-text');
    // refsCount counts the elements referenced, a repeated id once.
    const refsCount = r.distinctCount === undefined ? r.refs.length : r.distinctCount;
    return { text, refsCount, missing: r.missing.slice(0), flags };
  }

  function isIdRefEligibleTarget(node) {
    // IDREF policy: include hidden/aria-hidden/collapsed targets,
    // exclude only inertness or non-composed.
    if (!isElement(node)) return { eligible: false, reasons: ['notElement'] };

    // NOTE: `root` is not an eligibility boundary for IDREF targets.

    if (hasBlockingInert(node)) return { eligible: false, reasons: ['inert'] };

    return { eligible: true, reasons: [] };
  }

  function getTextFromIdRefsIdrefEligible(idrefString, _ctx, opts, from) {
    const r = withRepeatedRefs(resolveIdRefs(idrefString, _ctx, opts, from), idrefString);

    const texts = [];
    const excluded = []; // [{ id, reasons }]
    // Same shared-cycle-guard reuse as getTextFromIdRefs above.
    const visited = opts && opts.__idrefVisited instanceof Set ? opts.__idrefVisited : new Set();
    const readHere = new Map();
    for (const el of r.refs) {
      const elig = isIdRefEligibleTarget(el);
      if (!elig.eligible) {
        const id = trim(dom.get(el, 'getAttribute') && dom.getAttribute(el, 'id'));
        excluded.push({ id: id || null, reasons: elig.reasons.slice(0) });
        continue;
      }
      try {
        // A repeated id is read again, as in getTextFromRefs.
        const t = readHere.has(el)
          ? readHere.get(el)
          : readIdRefTargetText(el, visited, _ctx, opts);
        readHere.set(el, t);
        if (t) texts.push(t);
      } catch {}
    }

    const text = trim(texts.join(' '));
    const flags = r.flags.slice(0);
    if (!text && r.refs.length) flags.push('resolved-empty-text');

    if (excluded.length) flags.push('idref-excluded');

    return {
      text,
      refsCount: r.distinctCount === undefined ? r.refs.length : r.distinctCount,
      missing: r.missing.slice(0),
      excluded,
      flags
    };
  }

  // B) Accessible name / description helpers (mechanism-first, but scoped & deterministic)
  // Computes a wrapping/explicit <label>'s own text for the purpose of
  // naming ONE specific control inside it, excluding that control's own
  // subtree (matches HTML-AAM's "label text minus embedded control
  // content"). On purpose, it does NOT call back into
  // getAccessibleNameInfo/getContentNameInfo for descendants: only img
  // alt (getTextAlternativeInfo), aria-label (getAriaLabelInfo), and
  // aria-labelledby (getAriaLabelledByInfo) on descendants, all of which
  // are leaf-safe with respect to <label> lookups. This matters because
  // getAccessibleNameInfo calls this function, and getContentNameInfo's
  // own descendant walk calls getAccessibleNameInfo. If this function
  // routed back through either of those instead, a control nested inside
  // its own naming <label> (the exact case this exists to handle) would
  // recurse forever between "what's my name" and "what's my label's
  // content."
  function getLabelSubtreeNameInfo(labelEl, excludeEl, _ctx, opts) {
    if (!isElement(labelEl)) return { present: false, value: '', mechanism: 'none', flags: [] };
    // A label met again while its own text is being worked out is a cycle.
    if (__namingInProgress.has(labelEl)) {
      return { present: false, value: '', mechanism: 'label', flags: ['empty'] };
    }
    __namingInProgress.add(labelEl);
    try {
      return labelSubtreeNameInfo(labelEl, excludeEl, _ctx, opts);
    } finally {
      __namingInProgress.delete(labelEl);
    }
  }

  // A <label>'s text alternative, as accname computes it for the label
  // itself: its aria-labelledby (2B, unless the label is reached inside
  // another aria-labelledby traversal), its aria-label (2C), its content
  // with the labelled control left out (2E/2F, through getContentNameInfo,
  // which gives an embedded control its value), then its title (2I). This
  // is the order the naming rules used to read with their own copies.
  // <label aria-label="Toggle navigation" for="c"><svg aria-hidden="true">
  // names the checkbox "Toggle navigation" in Chromium; reading only the
  // label's content left it unnamed here.
  function labelSubtreeNameInfo(labelEl, excludeEl, _ctx, opts) {
    const found = (value, flag) => ({ present: true, value, mechanism: 'label', flags: [flag] });

    if (!(opts && opts.__inIdRefTraversal)) {
      const lb = getAriaLabelledByInfo(labelEl, _ctx, opts);
      if (lb && lb.present && lb.value) return found(lb.value, 'label-aria-labelledby');
    }
    const al = getAriaLabelInfo(labelEl);
    if (al && al.present && al.value) return found(al.value, 'label-aria-label');

    let content;
    try {
      content = getContentNameInfo(
        labelEl,
        _ctx,
        Object.assign({}, opts, { skipNode: excludeEl || undefined })
      );
    } catch {
      content = null;
    }
    if (content && content.present && trim(content.value)) {
      return { present: true, value: trim(content.value), mechanism: 'label', flags: [] };
    }

    const title = trim(getAttr(labelEl, 'title'));
    if (title) return found(title, 'label-title');

    return { present: false, value: '', mechanism: 'label', flags: ['empty'] };
  }

  // The name every <label> associated with a control gives it: each label's
  // text alternative, in document order, joined by spaces (HTML-AAM 4.1.1 to
  // 4.1.7: "if more than one label is associated, concatenate ... by DOM
  // order, delimited by spaces"). An empty label adds nothing. Two labels
  // for one field were read as the first alone, so
  // <label for="a">Address</label><label for="a">Mailing address</label>
  // named the field "Address" where Chromium says "Address Mailing address".
  function getAssociatedLabelsNameInfo(el, _ctx, opts) {
    const parts = [];
    for (const labelEl of getAssociatedLabelElements(el)) {
      // A hidden label names nothing (accname 2A: a hidden node that no
      // aria-labelledby references gives no text), unless the control is
      // hidden with it; a visually clipped label is rendered and counts.
      // <label for="t" style="display:none">Decoy</label> beside a visible
      // label added "Decoy" to the name Chromium leaves out.
      if (isLabelHiddenApartFromControl(labelEl, el)) continue;
      const info = getLabelSubtreeNameInfo(labelEl, el, _ctx, opts);
      if (info && info.present && info.value) parts.push(info.value);
    }
    const value = trim(parts.join(' '));
    return {
      present: !!value,
      value,
      mechanism: 'label',
      flags: parts.length > 1 ? ['labels-joined'] : []
    };
  }

  // ACT scopes every accessible-name rule to elements "included in the
  // accessibility tree" (c487ae link-name, 97a4e1 button-name and siblings),
  // and its glossary puts focusable aria-hidden content outside that set:
  // "Because they are hidden, these elements are considered not included in
  // the accessibility tree", even where a browser leaves them in it. The
  // defect they do represent, aria-hidden over content in the focus order,
  // belongs to aria-hidden-focus (ACT 6cfa84, WCAG 4.1.2).
  //
  // isAccTreeEligible keeps them eligible on purpose so aria-hidden-focus can
  // reach them, so naming rules need this narrower question instead.
  function isIncludedInAccessibilityTree(el) {
    const r = isAccTreeEligible(el);
    if (!r || !r.eligible) return false;
    const reasons = Array.isArray(r.reasons) ? r.reasons : [];
    return !reasons.some((x) => typeof x === 'string' && x.indexOf('ariaHiddenOverridden') === 0);
  }

  function getAccessibleNameInfo(el, _ctx, opts) {
    const flags = [];
    if (!isElement(el))
      return { present: false, value: '', mechanism: 'unsupported', flags: ['notElement'] };

    const key = __getNameOptsKey(opts);
    try {
      if (__accessibleNameCacheByKey && __accessibleNameCacheByKey.has(key)) {
        const wm = __accessibleNameCacheByKey.get(key);
        if (wm && wm instanceof WeakMap && wm.has(el)) {
          const c = wm.get(el);
          if (c && typeof c === 'object') {
            __perfInc('accessibleName.hit');
            return {
              present: !!c.present,
              value: c.value == null ? '' : String(c.value),
              mechanism: c.mechanism || 'none',
              flags: Array.isArray(c.flags) ? c.flags.slice(0) : []
            };
          }
        }
      }
    } catch {}
    __perfInc('accessibleName.miss');

    const aria = getAriaNameInfo(el, _ctx, opts);
    if (aria && aria.present && aria.value) {
      const out = {
        present: true,
        value: aria.value,
        mechanism: aria.mechanism,
        flags: flags.concat(aria.flags || [])
      };
      try {
        if (__accessibleNameCacheByKey && __nameComputationDepth === 0) {
          const wm =
            __accessibleNameCacheByKey.get(key) ||
            (__accessibleNameCacheByKey.set(key, new WeakMap()),
            __accessibleNameCacheByKey.get(key));
          if (wm && wm instanceof WeakMap)
            wm.set(el, {
              present: !!out.present,
              value: out.value,
              mechanism: out.mechanism,
              flags: out.flags.slice(0)
            });
        }
      } catch {}
      return out;
    }
    if (aria && aria.flags && aria.flags.length) {
      for (const f of aria.flags) flags.push(f);
    }

    // Native <label> association, `for` or wrapping, through
    // getAssociatedLabelElements, which gives none to an element that is not
    // labelable (a link, a div), as browsers do.
    try {
      // Seed the IDREF cycle guard with `el` itself before walking its own
      // label: a label whose content contains a descendant
      // aria-labelledby'd back to `el` (the very control being named --
      // self-contradictory, but not invalid markup) would otherwise
      // resolve that descendant via a brand-new getTextFromIdRefs Set that
      // has no idea `el`'s own name is already mid-computation,
      // round-tripping back through this exact label once before the
      // (correctly guarded) inner resolution stops it -- doubling every
      // part of the label's text. See computeIdRefTargetTextAlternative's
      // own __idrefVisited comment for the general mechanism this reuses.
      const labelOpts = Object.assign({}, opts, { __idrefVisited: new Set([el]) });
      const labels = getAssociatedLabelsNameInfo(el, _ctx, labelOpts);
      if (labels.present && labels.value) {
        const out = {
          present: true,
          value: labels.value,
          mechanism: 'label',
          flags: flags.concat(labels.flags)
        };
        try {
          if (__accessibleNameCacheByKey && __nameComputationDepth === 0) {
            const wm =
              __accessibleNameCacheByKey.get(key) ||
              (__accessibleNameCacheByKey.set(key, new WeakMap()),
              __accessibleNameCacheByKey.get(key));
            if (wm && wm instanceof WeakMap)
              wm.set(el, {
                present: true,
                value: out.value,
                mechanism: out.mechanism,
                flags: out.flags.slice(0)
              });
          }
        } catch {}
        return out;
      }
    } catch {}

    // The alt attribute is accname's own next naming source for img/area/
    // input[type=image] -- ranked above title, below ARIA naming and real
    // <label> association -- so this general-purpose function needs the
    // same source getTextAlternativeInfo already applies specifically to
    // these tags (kept as a direct attribute read here, not a call into
    // getTextAlternativeInfo, since that function itself calls back into
    // this one when alt is absent).
    const tagForAlt = lower(dom.tagName(el));
    const typeForAlt = tagForAlt === 'input' ? lower(getAttr(el, 'type')) : '';
    const isImageLikeForAlt =
      tagForAlt === 'img' ||
      tagForAlt === 'area' ||
      (tagForAlt === 'input' && typeForAlt === 'image');
    if (isImageLikeForAlt) {
      const altText = trim(getAttr(el, 'alt'));
      if (altText) {
        const out = { present: true, value: altText, mechanism: 'alt', flags };
        try {
          if (__accessibleNameCacheByKey && __nameComputationDepth === 0) {
            const wm =
              __accessibleNameCacheByKey.get(key) ||
              (__accessibleNameCacheByKey.set(key, new WeakMap()),
              __accessibleNameCacheByKey.get(key));
            if (wm && wm instanceof WeakMap)
              wm.set(el, {
                present: true,
                value: out.value,
                mechanism: out.mechanism,
                flags: out.flags.slice(0)
              });
          }
        } catch {}
        return out;
      }
    }

    // An SVG element is named by its first direct child <title> (SVG-AAM),
    // after ARIA and before the title attribute, so
    // <svg><a href="/next"><title>Next page</title>…</a></svg> is a link
    // named "Next page". A presentational one has no name from it.
    const svgTitle = getSvgTitleChildText(el);
    if (svgTitle) {
      const out = { present: true, value: svgTitle, mechanism: 'svg-title', flags };
      try {
        if (__accessibleNameCacheByKey && __nameComputationDepth === 0) {
          const wm =
            __accessibleNameCacheByKey.get(key) ||
            (__accessibleNameCacheByKey.set(key, new WeakMap()),
            __accessibleNameCacheByKey.get(key));
          if (wm && wm instanceof WeakMap)
            wm.set(el, {
              present: true,
              value: out.value,
              mechanism: out.mechanism,
              flags: out.flags.slice(0)
            });
        }
      } catch {}
      return out;
    }

    // POLICY NOTE (revisit if ever reconsidered): title is accepted here as
    // a last-resort accessible-name source, matching HTML-AAM/accname. This
    // is a spec-compliant choice, but title is a weak
    // mechanism in practice (no touch/mobile exposure, inconsistent
    // screen-reader support, no visible affordance for sighted users), and
    // this is the shared function nearly every accessible-name-dependent
    // rule in the engine goes through. Flagged here so it isn't silently
    // load-bearing.
    const title = trim(getAttr(el, 'title'));
    if (title) {
      flags.push('title-used');
      const out = { present: true, value: title, mechanism: 'title', flags };
      try {
        if (__accessibleNameCacheByKey && __nameComputationDepth === 0) {
          const wm =
            __accessibleNameCacheByKey.get(key) ||
            (__accessibleNameCacheByKey.set(key, new WeakMap()),
            __accessibleNameCacheByKey.get(key));
          if (wm && wm instanceof WeakMap)
            wm.set(el, {
              present: true,
              value: out.value,
              mechanism: out.mechanism,
              flags: out.flags.slice(0)
            });
        }
      } catch {}
      return out;
    }

    const out = { present: false, value: '', mechanism: 'none', flags };
    try {
      if (__accessibleNameCacheByKey && __nameComputationDepth === 0) {
        const wm =
          __accessibleNameCacheByKey.get(key) ||
          (__accessibleNameCacheByKey.set(key, new WeakMap()), __accessibleNameCacheByKey.get(key));
        if (wm && wm instanceof WeakMap)
          wm.set(el, {
            present: false,
            value: '',
            mechanism: 'none',
            flags: out.flags.slice(0)
          });
      }
    } catch {}
    return out;
  }

  function getAccessibleDescriptionInfo(el, _ctx, opts) {
    const flags = [];
    if (!isElement(el))
      return { present: false, value: '', mechanism: 'unsupported', flags: ['notElement'] };

    const key = __getDescOptsKey(opts);
    try {
      if (__accessibleDescCacheByKey && __accessibleDescCacheByKey.has(key)) {
        const wm = __accessibleDescCacheByKey.get(key);
        if (wm && wm instanceof WeakMap && wm.has(el)) {
          const c = wm.get(el);
          if (c && typeof c === 'object') {
            __perfInc('accessibleDesc.hit');
            return {
              present: !!c.present,
              value: c.value == null ? '' : String(c.value),
              mechanism: c.mechanism || 'none',
              flags: Array.isArray(c.flags) ? c.flags.slice(0) : []
            };
          }
        }
      }
    } catch {}
    __perfInc('accessibleDesc.miss');

    const describedBy = trim(getAttr(el, 'aria-describedby'));
    const describedByElements = describedBy ? [] : getReflectedRefs(el, 'aria-describedby');
    if (describedBy || describedByElements.length) {
      const t = describedBy
        ? getTextFromIdRefs(describedBy, _ctx, opts, el)
        : getTextFromRefs({ refs: describedByElements, missing: [], flags: [] }, _ctx, opts);
      for (const f of t.flags) flags.push(f);
      if (t.text) {
        const out = { present: true, value: t.text, mechanism: 'aria-describedby', flags };
        try {
          if (__accessibleDescCacheByKey) {
            const wm =
              __accessibleDescCacheByKey.get(key) ||
              (__accessibleDescCacheByKey.set(key, new WeakMap()),
              __accessibleDescCacheByKey.get(key));
            if (wm && wm instanceof WeakMap)
              wm.set(el, {
                present: true,
                value: out.value,
                mechanism: out.mechanism,
                flags: out.flags.slice(0)
              });
          }
        } catch {}
        return out;
      }
      flags.push('empty');
    }

    const allowTitle = !!(opts && opts.allowTitle === true);
    if (allowTitle) {
      const title = trim(getAttr(el, 'title'));
      if (title) {
        flags.push('title-used');
        const out = { present: true, value: title, mechanism: 'title', flags };
        try {
          if (__accessibleDescCacheByKey) {
            const wm =
              __accessibleDescCacheByKey.get(key) ||
              (__accessibleDescCacheByKey.set(key, new WeakMap()),
              __accessibleDescCacheByKey.get(key));
            if (wm && wm instanceof WeakMap)
              wm.set(el, {
                present: true,
                value: out.value,
                mechanism: out.mechanism,
                flags: out.flags.slice(0)
              });
          }
        } catch {}
        return out;
      }
    }

    const out = { present: false, value: '', mechanism: 'none', flags };
    try {
      if (__accessibleDescCacheByKey) {
        const wm =
          __accessibleDescCacheByKey.get(key) ||
          (__accessibleDescCacheByKey.set(key, new WeakMap()), __accessibleDescCacheByKey.get(key));
        if (wm && wm instanceof WeakMap)
          wm.set(el, {
            present: false,
            value: '',
            mechanism: 'none',
            flags: out.flags.slice(0)
          });
      }
    } catch {}
    return out;
  }

  // <canvas> fallback content is the element's *children*, not just its
  // rendered text. A documented HTML5 technique is an equivalent <img
  // alt="..."> (or similarly self-describing element) inside <canvas>.
  // textContent alone misses that, since alt text isn't part of it.
  function __hasMeaningfulCanvasFallbackDescendant(container) {
    try {
      if (!container || !dom.get(container, 'querySelectorAll')) return false;

      const imgs = dom.querySelectorAll(container, 'img[alt]');
      for (const img of imgs) {
        if (trim(dom.get(img, 'getAttribute') && dom.getAttribute(img, 'alt'))) return true;
      }

      const areas = dom.querySelectorAll(container, 'area[alt]');
      for (const area of areas) {
        if (trim(dom.get(area, 'getAttribute') && dom.getAttribute(area, 'alt'))) return true;
      }

      const named = dom.querySelectorAll(container, '[aria-label]');
      for (const n of named) {
        if (trim(dom.get(n, 'getAttribute') && dom.getAttribute(n, 'aria-label'))) return true;
      }

      return false;
    } catch {
      return false;
    }
  }

  // getTextAlternativeSignal: placeholder and generic words, matched against
  // the whole text alternative.
  const TA_PLACEHOLDER_WORDS = {
    en: [
      'image',
      'img',
      'picture',
      'pic',
      'photo',
      'photograph',
      'graphic',
      'icon',
      'logo',
      'banner',
      'alt',
      'alt text',
      'alternative text',
      'image description',
      'description',
      'placeholder',
      'image placeholder',
      'tbd',
      'todo',
      'untitled',
      'spacer',
      'blank',
      'null',
      'undefined',
      'test'
    ],
    de: [
      'bild',
      'foto',
      'grafik',
      'abbildung',
      'symbol',
      'logo',
      'platzhalter',
      'bildbeschreibung',
      'alternativtext',
      'ohne titel',
      'unbenannt'
    ],
    es: [
      'imagen',
      'foto',
      'fotografía',
      'gráfico',
      'icono',
      'ícono',
      'logo',
      'logotipo',
      'marcador de posición',
      'descripción de la imagen',
      'texto alternativo',
      'sin título'
    ],
    fr: [
      'image',
      'photo',
      'photographie',
      'illustration',
      'graphique',
      'icône',
      'logo',
      'espace réservé',
      "description de l'image",
      'texte alternatif',
      'sans titre'
    ],
    ja: [
      '画像',
      '写真',
      'イメージ',
      '図',
      'アイコン',
      'ロゴ',
      '代替テキスト',
      '画像の説明',
      '無題',
      'ダミー'
    ]
  };

  // Openings that say the image is an image, followed by what it shows.
  const TA_REDUNDANT_PREFIXES = {
    en: [
      'image of ',
      'an image of ',
      'picture of ',
      'a picture of ',
      'photo of ',
      'a photo of ',
      'photograph of ',
      'a photograph of ',
      'graphic of ',
      'image: ',
      'picture: ',
      'photo: '
    ],
    de: ['bild von ', 'ein bild von ', 'foto von ', 'ein foto von ', 'bild: ', 'foto: '],
    es: [
      'imagen de ',
      'una imagen de ',
      'foto de ',
      'una foto de ',
      'fotografía de ',
      'imagen: ',
      'foto: '
    ],
    fr: [
      'image de ',
      "image d'",
      'une image de ',
      "une image d'",
      'photo de ',
      "photo d'",
      'une photo de ',
      "une photo d'",
      'image : ',
      'photo : ',
      'image: ',
      'photo: '
    ],
    ja: ['画像:', '写真:']
  };
  // Japanese says it at the end: 「富士山の写真」.
  const TA_REDUNDANT_SUFFIXES_JA = ['の画像', 'の写真', 'のイメージ'];

  const TA_MAX_LENGTH = 150;
  const TA_IMAGE_FILE_RE =
    /^\S(?:.*\S)?\.(?:apng|avif|bmp|gif|heic|heif|ico|jfif|jpe?g|png|svg|tiff?|webp)$/i;
  // Names cameras, phones and screenshot tools give files.
  const TA_GENERATED_NAME_RE =
    /^(?:img|image|dsc[nf]?|pxl|mvimg|gopr|photo|screenshot)[ _-]?\d{3}[\d _-]*$/i;
  const TA_URL_RE = /^(?:https?:\/\/|www\.)\S+$/i;

  // NFKC folds full-width forms (：, Ａ) and the curly apostrophe is folded,
  // as in link-name-quality; trailing punctuation is not part of the word.
  function normalizeTextAlternative(s) {
    return String(s || '')
      .normalize('NFKC')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  // Steps back over trailing punctuation and spaces: /[...]+$/ retried the
  // run from every position in it, which took seconds on a long value.
  function stripTrailingPunctuationTA(s) {
    let end = s.length;
    while (end > 0 && /[\s.,;:!?。、]/.test(s[end - 1])) end--;
    return s.slice(0, end).trim();
  }

  // Primary language subtag of the nearest lang attribute, crossing shadow
  // roots; '' when none is declared.
  function textAlternativeLangOf(node) {
    let n = node;
    // Bounded as a safety net only: a walk up a real tree always ends.
    for (let steps = 0; n && steps < 100000; steps++) {
      if (dom.nodeType(n) === 1 && dom.get(n, 'getAttribute')) {
        const v = dom.getAttribute(n, 'lang');
        if (v != null) return v.trim().split('-')[0].toLowerCase();
      }
      n = dom.parentNode(n) || dom.host(n) || null;
    }
    return '';
  }

  function textAlternativeWordsFor(byLang, lang) {
    const out = byLang.en.slice();
    if (lang && lang !== 'en' && Object.prototype.hasOwnProperty.call(byLang, lang))
      out.push(...byLang[lang]);
    return out;
  }

  function textAlternativeFileName(el) {
    if (!el || typeof dom.get(el, 'getAttribute') !== 'function') return '';
    let src;
    try {
      src = String(dom.getAttribute(el, 'src') || '');
    } catch {
      return '';
    }
    const path = src.split(/[?#]/)[0];
    let name = path.slice(path.lastIndexOf('/') + 1);
    try {
      name = decodeURIComponent(name);
    } catch {}
    return normalizeTextAlternative(name);
  }

  // What makes a text alternative look like something other than a
  // description: { altSignal } ('file-name', 'url', 'placeholder',
  // 'redundant-prefix', or 'too-long' with length and limit), or null for
  // ordinary text. `text` is the alternative to judge (an img's alt, an
  // area's or input's name); `el` gives its language and, through src, its
  // own file name. Word lists: English always, plus the element's language.
  function getTextAlternativeSignal(el, rawAlt) {
    if (rawAlt == null || !String(rawAlt).trim()) return null;
    const alt = normalizeTextAlternative(rawAlt);
    const word = stripTrailingPunctuationTA(alt);

    if (TA_IMAGE_FILE_RE.test(alt) || TA_GENERATED_NAME_RE.test(word))
      return { altSignal: 'file-name' };
    const fileName = textAlternativeFileName(el);
    const stem = fileName.replace(/\.[a-z0-9]+$/, '');
    if (
      fileName &&
      (alt === fileName || (stem && word === stem && !/\s/.test(word) && /_|\d\d|-.*-/.test(word)))
    ) {
      return { altSignal: 'file-name' };
    }

    if (TA_URL_RE.test(alt)) return { altSignal: 'url' };

    // Only symbols ("★★★★☆", "→"): not a placeholder word, but read one
    // symbol at a time, or not at all.
    if (!/[\p{L}\p{N}]/u.test(alt)) return { altSignal: 'symbols' };

    const lang = textAlternativeLangOf(el);
    if (textAlternativeWordsFor(TA_PLACEHOLDER_WORDS, lang).includes(word)) {
      return { altSignal: 'placeholder' };
    }

    const prefixed = textAlternativeWordsFor(TA_REDUNDANT_PREFIXES, lang).some(
      (p) => alt.length > p.length && alt.startsWith(p)
    );
    const suffixed =
      lang === 'ja' &&
      TA_REDUNDANT_SUFFIXES_JA.some((x) => word.length > x.length && word.endsWith(x));
    if (prefixed || suffixed) return { altSignal: 'redundant-prefix' };

    const length = [...String(rawAlt).trim()].length;
    if (length > TA_MAX_LENGTH) {
      return { altSignal: 'too-long', length, limit: TA_MAX_LENGTH };
    }
    return null;
  }

  // The message for a getTextAlternativeSignal result, shared by the rules
  // that report one: summary and hint in English, and the i18n keys and
  // params that translate them. `element` is how the summary names the
  // element: 'img', 'area', 'input type="image"'. Each entry: the key
  // suffix, the summary, the summary quoting the text ('' for none), the
  // hint.
  const TA_SIGNAL_MESSAGES = {
    'file-name': [
      'FileName',
      'The text alternative of this <{{element}}> looks like a file name.',
      'The text alternative of this <{{element}}>, "{{text}}", looks like a file name.',
      'A file name tells someone who can’t see the image nothing about it. Replace it with text that says what the image shows or, on a link or button, where it leads or what it does. Keep it only if the file name is itself what the image shows, such as a screenshot of a file list.'
    ],
    url: [
      'Url',
      'The text alternative of this <{{element}}> is a web address.',
      'The text alternative of this <{{element}}>, "{{text}}", is a web address.',
      'An address does not say what the image shows or does. Replace it with text that says what the image shows or, on a link or button, where it leads or what it does. Keep it only if the address is itself what the image shows, such as an image of a printed web address.'
    ],
    placeholder: [
      'Placeholder',
      'The text alternative of this <{{element}}> is a placeholder or a generic word.',
      'The text alternative of this <{{element}}>, "{{text}}", is a placeholder or a generic word.',
      'Words such as “image”, “logo” or “TBD” don’t say what the image shows or does. Replace it with text that says what the image shows or, on a link or button, where it leads or what it does; an <img> that is only decorative takes alt="" instead. The word is fine only if it is all the image conveys, such as an image of that word.'
    ],
    symbols: [
      'Symbols',
      'The text alternative of this <{{element}}> is made only of symbols.',
      'The text alternative of this <{{element}}>, "{{text}}", is made only of symbols.',
      'Screen readers read symbols one by one, by their names, or skip them, so “★★★★☆” may be read as five separate stars, or as nothing. Replace them with words that say what they mean, such as “4 out of 5 stars”.'
    ],
    'redundant-prefix': [
      'RedundantPrefix',
      'The text alternative of this <{{element}}> starts by saying it is an image.',
      'The text alternative of this <{{element}}>, "{{text}}", starts by saying it is an image.',
      'Screen readers already announce an image, so an opening such as “image of” or “photo of” is said twice. Remove it, unless the kind of image matters, such as a photograph shown beside a painting of the same scene.'
    ],
    'too-long': [
      'TooLong',
      'The text alternative of this <{{element}}> is {{length}} characters long.',
      '',
      'A text alternative is read in one go and can’t be navigated. If the image needs a long description, such as a chart or a diagram, keep the text alternative short and give the details in text on the page or in a linked description. A long one is fine when the image holds that much text itself, such as a short quotation.'
    ]
  };

  // With text, the text alternative judged, the summary quotes it, cut to
  // 80 characters: a name from aria-labelledby is not in the element's
  // markup. A too-long one is not quoted.
  function describeTextAlternativeSignal(signal, element, text) {
    const entry = signal && TA_SIGNAL_MESSAGES[signal.altSignal];
    if (!entry) return null;
    const params = { element: String(element || '') };
    if (signal.length) params.length = signal.length;
    const all = entry[2] && text != null ? trim(String(text)).replace(/\s+/g, ' ') : '';
    if (all) params.text = all.length > 80 ? `${all.slice(0, 79)}…` : all;
    const fill = (t) =>
      t.replace(/\{\{(\w+)\}\}/g, (m, k) => (params[k] != null ? String(params[k]) : m));
    return {
      summary: fill(all ? entry[2] : entry[1]),
      hint: entry[3],
      i18n: {
        summaryKey: 'textAlternative_summary_cantTell' + entry[0] + (all ? 'Quoted' : ''),
        hintKey: 'textAlternative_hint_cantTell' + entry[0],
        params
      }
    };
  }

  // C) Text alternative helper (mechanism-aware by element/type)
  function getTextAlternativeInfo(el, _ctx, opts) {
    const flags = [];
    if (!isElement(el)) {
      return {
        present: false,
        value: '',
        mechanism: 'unsupported',
        requiredMechanism: 'unknown',
        flags: ['notElement']
      };
    }

    const tag = lower(dom.tagName(el));
    const type = tag === 'input' ? lower(getAttr(el, 'type')) : '';

    const isImageLike = tag === 'img' || tag === 'area' || (tag === 'input' && type === 'image');

    if (isImageLike) {
      const altRaw = getAttr(el, 'alt');
      const altPresent = altRaw != null;
      const altText = trim(altRaw);

      if (altPresent) {
        if (!altText) flags.push('alt-empty');
        return {
          present: true,
          value: altText,
          mechanism: 'alt',
          requiredMechanism: 'alt',
          flags
        };
      }

      // Missing alt is a real issue even if an accessible name exists.
      const name = getAccessibleNameInfo(el, _ctx, opts);
      if (name && name.present && name.value) flags.push('name-present-but-alt-missing');
      flags.push('alt-missing');

      return {
        present: false,
        value: name && name.present ? name.value || '' : '',
        mechanism: name && name.present ? 'accessible-name' : 'none',
        requiredMechanism: 'alt',
        flags: flags.concat(name && name.flags ? name.flags.slice(0) : [])
      };
    }

    if (tag === 'canvas') {
      // <canvas> is not a labelable element (no browser computes an
      // accessible name from <label for="...">), so only ARIA naming
      // (and title, as a generic last-resort accname source) count,
      // unlike getAccessibleNameInfo, which also accepts native
      // <label> associations. An ARIA name comes first, as browsers name
      // the element from it; the fallback content is what the canvas holds,
      // and its text alternative only when nothing names it.
      const aria = getAriaNameInfo(el, _ctx, opts);
      if (aria && aria.present && aria.value) {
        return {
          present: true,
          value: aria.value,
          mechanism: aria.mechanism || 'aria',
          requiredMechanism: 'fallback-or-name',
          flags: flags.concat(aria.flags ? aria.flags.slice(0) : [])
        };
      }

      const fallbackText = trim(dom.textContent(el) || '');
      if (fallbackText || __hasMeaningfulCanvasFallbackDescendant(el)) {
        return {
          present: true,
          value: fallbackText || 'fallback-content',
          mechanism: 'canvas-fallback',
          requiredMechanism: 'fallback-or-name',
          flags
        };
      }

      const title = trim(getAttr(el, 'title'));
      if (title) {
        return {
          present: true,
          value: title,
          mechanism: 'title',
          requiredMechanism: 'fallback-or-name',
          flags: flags.concat(['title-used'])
        };
      }

      return {
        present: false,
        value: '',
        mechanism: 'none',
        requiredMechanism: 'fallback-or-name',
        flags: flags.concat(aria && aria.flags ? aria.flags.slice(0) : [])
      };
    }

    return {
      present: false,
      value: '',
      mechanism: 'unsupported',
      requiredMechanism: 'unknown',
      flags: ['unsupported-element']
    };
  }

  // Text of an SVG element's first <title> child, the name source SVG-AAM
  // uses after aria-labelledby and aria-label. '' when the element is not in
  // the SVG namespace, has no such child, or carries role none/presentation
  // (which a <title> does not override: it is not a global ARIA attribute).
  function getSvgTitleChildText(node) {
    try {
      if (!isElement(node) || dom.namespaceURI(node) !== 'http://www.w3.org/2000/svg') return '';
      const role = aria.getExplicitRole(node);
      if (role === 'none' || role === 'presentation') return '';
      return getSvgChildText(node, 'title');
    } catch {}
    return '';
  }

  // The text of an SVG element's first direct child <title> or <desc>
  // (`tag`), wherever it is among the children: SVG-AAM names an element by
  // "a direct child title element" and describes it by "a direct child desc
  // element", in no particular position. The first one counts, as in
  // browsers, so an empty first <title> before another leaves the element
  // unnamed. White space is collapsed; '' when there is none, or for an
  // element outside the SVG namespace. The element's role is not looked at.
  function getSvgChildText(node, tag) {
    try {
      if (!isElement(node) || dom.namespaceURI(node) !== 'http://www.w3.org/2000/svg') return '';
      const want = lower(tag);
      for (let kid = dom.firstElementChild(node); kid; kid = dom.nextElementSibling(kid)) {
        if (
          lower(dom.localName(kid)) === want &&
          dom.namespaceURI(kid) === dom.namespaceURI(node)
        ) {
          return trim(String(dom.textContent(kid) || '').replace(/\s+/g, ' '));
        }
      }
    } catch {}
    return '';
  }

  // C.1) "Name from content": recursive accname-aligned content-name computation.
  //
  // Rationale: the accname spec's "name from content" step (2F) is recursive:
  // for each child node, use that CHILD's own accessible name if it has one
  // (aria-label/aria-labelledby/native <label>/title, or `alt` for image-like
  // elements) rather than only concatenating literal text nodes. A naive
  // TreeWalker(SHOW_TEXT)-only walk misses any descendant that gets its
  // name from an attribute rather than visible text, e.g. a logo link
  // `<a href="..."><img alt="Company Name"></a>` or an icon-only button
  // `<button><span role="img" aria-label="Close"></span></button>`.
  // How an element breaks the text around it, from its computed display:
  // 'inline' (no break: <b>Down</b>load reads "Download"), 'inline-box'
  // (inline-block, inline-flex and the like: a break in an accessible name,
  // none in visible text) or 'block' (a new line in visible text, a space in
  // a name). Absolute and fixed positioning, floats and being a flex or grid
  // item make a box block-level (CSS Display "blockification"), which
  // browsers report in the computed value and jsdom doesn't, so it is
  // applied here. A <br> breaks the line; `display: contents` and `none`
  // have no box of their own and break nothing.
  const __INLINE_BOX_DISPLAYS = {
    'inline-block': 1,
    'inline-flex': 1,
    'inline-grid': 1,
    'inline-table': 1,
    'inline-flow-root': 1
  };
  function getTextBoundaryKind(el) {
    if (!isElement(el)) return 'inline';
    if (lower(dom.tagName(el)) === 'br') return 'block';
    const cs = computedStyle(el) || {};
    const display = lower(cs.display || '');
    if (!display || display === 'none' || display === 'contents') return 'inline';
    const position = lower(cs.position || '');
    const float = lower(cs.cssFloat || cs.float || '');
    let blockified = position === 'absolute' || position === 'fixed' || (float && float !== 'none');
    if (!blockified) {
      const parent = dom.parentElement(el);
      const parentDisplay = parent ? lower((computedStyle(parent) || {}).display || '') : '';
      blockified = /(^|-)(flex|grid)$/.test(parentDisplay);
    }
    if (blockified) return 'block';
    if (display === 'inline' || display.indexOf('ruby') === 0) return 'inline';
    if (__INLINE_BOX_DISPLAYS[display]) return 'inline-box';
    return 'block';
  }

  // A <meta name="viewport"> content attribute, read as browsers read it
  // (CSS Viewport, parsing the content attribute; Chromium's parser): a name
  // and its value each end at whitespace, ',', ';' or '='; whitespace and
  // separators between pairs are skipped, so 'width=device-width
  // user-scalable=no' is two settings; a name with no value takes the empty
  // value; a later setting replaces an earlier one; case doesn't matter.
  // Returns the settings and what they do to zoom: userScalable is false when
  // zoom is blocked (no, an unparsable value, a number between -1 and 1);
  // maximumScale is the cap as a number, with yes as 1, no and unparsable
  // values as 0, device-width and device-height as 10, and null for a
  // negative value, which browsers ignore. Each is undefined when absent.
  function readViewportContent(raw) {
    const s = String(raw == null ? '' : raw).toLowerCase();
    const n = s.length;
    const isSep = (c) =>
      c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '=' || c === ',' || c === ';';
    const values = {};
    let i = 0;
    while (i < n) {
      while (i < n && isSep(s[i])) i++;
      if (i >= n) break;
      const k0 = i;
      while (i < n && !isSep(s[i])) i++;
      const key = s.slice(k0, i);
      // On to its '=', but not past a ','.
      while (i < n && s[i] !== '=' && s[i] !== ',') i++;
      while (i < n && isSep(s[i]) && s[i] !== ',') i++;
      const v0 = i;
      while (i < n && !isSep(s[i])) i++;
      // Defined, not assigned: a read-only value of that name on
      // Object.prototype (width) refuses none (round 12, F12-4).
      Object.defineProperty(values, key, {
        value: s.slice(v0, i),
        writable: true,
        enumerable: true,
        configurable: true
      });
    }
    const number = (v) => {
      if (v === 'yes') return 1;
      if (v === 'no') return 0;
      if (v === 'device-width' || v === 'device-height') return 10;
      const f = Number.parseFloat(v);
      return Number.isFinite(f) ? f : 0;
    };
    let userScalable;
    if (Object.prototype.hasOwnProperty.call(values, 'user-scalable')) {
      const v = values['user-scalable'];
      if (v === 'yes' || v === 'device-width' || v === 'device-height') userScalable = true;
      else if (v === 'no') userScalable = false;
      else userScalable = Math.abs(number(v)) >= 1;
    }
    let maximumScale;
    if (Object.prototype.hasOwnProperty.call(values, 'maximum-scale')) {
      const m = number(values['maximum-scale']);
      maximumScale = m < 0 ? null : m;
    }
    return { values, userScalable, maximumScale };
  }

  // Whether the document has a layout to measure (a browser), not jsdom's
  // zero-size boxes: the root element of a rendered page has a box.
  function hasLayoutOf(node) {
    try {
      const root = dom.documentElement(dom.ownerDocument(node));
      const r = root && dom.getBoundingClientRect(root);
      return !!r && (r.width > 0 || r.height > 0);
    } catch {
      return false;
    }
  }

  // Content names asked for at the top level with no options, kept for the
  // run: the name rules each ask for the same links' and buttons' content.
  const __contentNameCache = new WeakMap();
  function getContentNameInfo(el, _ctx, opts) {
    const cacheable = !opts && __nameComputationDepth === 0 && isElement(el);
    let info = cacheable ? __contentNameCache.get(el) : null;
    if (!info) {
      info = computeContentNameInfo(el, _ctx, opts);
      if (cacheable) __contentNameCache.set(el, info);
    }
    return cacheable ? { ...info, flags: info.flags.slice(0) } : info;
  }

  function computeContentNameInfo(el, _ctx, opts) {
    const flags = [];
    if (!isElement(el))
      return { present: false, value: '', mechanism: 'unsupported', flags: ['notElement'] };

    // Shares __nameComputationDepth with computeIdRefTargetTextAlternative;
    // see that function's header comment for why a single per-call
    // guard isn't enough on its own.
    if (__nameComputationDepth >= __NAME_COMPUTATION_MAX_DEPTH) {
      return { present: false, value: '', mechanism: 'none', flags: ['depth-limit'] };
    }

    const maxNodes =
      opts && Number.isFinite(opts.maxContentNodes) ? Math.max(1, opts.maxContentNodes) : 5000;
    let visitedCount = 0;
    let truncated = false;
    // How deep the walk is in el's content. Past MAX_CONTENT_DEPTH levels
    // (Chrome gives no name from content 100 levels down) the name is not
    // worked out, as at the computation's own depth limit: the recursion
    // would otherwise run out of stack thousands of levels down.
    const MAX_CONTENT_DEPTH = 256;
    let level = 0;
    let tooDeep = false;

    // WAI-ARIA's Global States and Properties set -- used below to decide
    // whether a role="presentation"/"none" image-like descendant has been
    // restored to a real node by conflict resolution (same list as
    // aria-required-parent.js/aria-prohibited-children.js's GLOBAL_ARIA_ATTRS).
    const GLOBAL_ARIA_ATTRS_FOR_CONTENT_NAME = [
      'aria-atomic',
      'aria-braillelabel',
      'aria-brailleroledescription',
      'aria-busy',
      'aria-controls',
      'aria-current',
      'aria-describedby',
      'aria-description',
      'aria-details',
      'aria-disabled',
      'aria-dropeffect',
      'aria-errormessage',
      'aria-flowto',
      'aria-grabbed',
      'aria-haspopup',
      'aria-hidden',
      'aria-invalid',
      'aria-keyshortcuts',
      'aria-label',
      'aria-labelledby',
      'aria-live',
      'aria-owns',
      'aria-relevant',
      'aria-roledescription'
    ];

    function isImageLikeNode(node) {
      const tag = lower(dom.tagName(node));
      const type = tag === 'input' ? lower(getAttr(node, 'type')) : '';
      return tag === 'img' || tag === 'area' || (tag === 'input' && type === 'image');
    }

    function collect(node, parts) {
      if (truncated) return;
      if (level >= MAX_CONTENT_DEPTH) {
        tooDeep = true;
        truncated = true;
        return;
      }
      level += 1;
      try {
        collectAt(node, parts);
      } finally {
        level -= 1;
      }
    }

    function collectAt(node, parts) {
      visitedCount += 1;
      if (visitedCount > maxNodes) {
        truncated = true;
        if (flags.indexOf('truncated') === -1) flags.push('truncated');
        return;
      }

      // Text keeps its own whitespace: pieces of text in inline elements
      // join as they are written, so <b>Down</b>load is "Download".
      if (dom.nodeType(node) === 3) {
        // Element children are checked for eligibility below, which sees a
        // content-visibility:hidden ancestor; text has no such check, so its
        // parent's own value is read here. Without it the text of
        // `<button style="content-visibility:hidden">Save</button>` named
        // the button, though nothing is drawn in it and Chromium gives it
        // no name. A directly referenced hidden target still counts.
        // Text right inside a closed <details> is in its hidden content,
        // as only the first <summary> is drawn.
        if (!(opts && opts.includeHidden)) {
          const parent = composedParent(node);
          if (parent && isElement(parent)) {
            if (
              lower(dom.localName(parent) || '') === 'details' &&
              !dom.hasAttribute(parent, 'open')
            )
              return;
            let cs;
            try {
              cs = computedStyle(parent);
            } catch {
              cs = null;
            }
            if (contentVisibilityHidesContents(cs)) return;
          }
        }
        const t = dom.nodeValue(node);
        if (t) parts.push(t);
        return;
      }

      if (!isElement(node)) return;

      // An SVG <title> or <desc> is never content (SVG-AAM: no accessible
      // object); it names or describes its parent, read where that parent
      // is named. Chromium gives an SVG <title> display: inline and jsdom
      // none, so without this the same markup named a link in one and not
      // the other, and a presentational <svg>'s <title> named its link.
      {
        const local = lower(dom.localName(node));
        if (
          (local === 'title' || local === 'desc') &&
          dom.namespaceURI(node) === 'http://www.w3.org/2000/svg'
        )
          return;
        // Nor is an <svg>'s drawn <text> the content of an element outside
        // that <svg>: Chromium names <a href="#"><svg><text>Go</text></svg>
        // </a> "" (the <svg> speaks only with its own name). A link drawn
        // inside the <svg> is still named from its <text>.
        if (local === 'text' && dom.namespaceURI(node) === 'http://www.w3.org/2000/svg') {
          const svgRoot = dom.closest(node, 'svg');
          if (svgRoot && svgRoot !== el && dom.contains(el, svgRoot)) return;
        }
        // Nor is a ruby annotation (<rt>) or its fallback parenthesis
        // (<rp>): Chromium names <button><ruby>漢<rt>kan</rt></ruby></button>
        // "漢", from the base text alone.
        if (
          (local === 'rt' || local === 'rp') &&
          dom.namespaceURI(node) === 'http://www.w3.org/1999/xhtml'
        )
          return;
      }

      // opts.skipNode: the control a <label> is being read for. Its own name
      // is not part of the label's text (accname 2E), so a wrapping label
      // with nothing else in it names nothing.
      if (opts && opts.skipNode === node) return;

      // Skip anything not exposed to the accessibility tree (hidden,
      // aria-hidden, display:none, inert, etc.), same scope as
      // isAccTreeEligible, so a hidden descendant never contributes.
      //
      // Exception: opts.includeHidden (set by computeIdRefTargetTextAlternative
      // when the aria-labelledby/aria-describedby TARGET itself is hidden)
      // skips this check entirely except for tags that never render at all.
      // Per the accname spec, a directly-referenced target's own hidden
      // state doesn't block name computation, and that bypass covers the
      // target's whole subtree, not just the target element. Without it,
      // several elements labelled by distinct-but-hidden targets would all
      // resolve to unnamed and collapse into one false "not unique" cluster
      // (landmark-unique, dialog/tab/menuitem-name-present, etc.).
      if (opts && opts.includeHidden) {
        const tag = lower(dom.tagName(node));
        if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'template') return;
      } else {
        let eligible;
        try {
          const eligRes = isAccTreeEligible(node);
          eligible = !!(eligRes && eligRes.eligible);
        } catch {
          eligible = true;
        }
        if (!eligible) return;
      }

      if (isImageLikeNode(node)) {
        // A role="presentation"/"none" image contributes nothing -- per
        // ACT ffd0e9's own clarification, alt does not trigger
        // Presentational Roles Conflict Resolution (it is not an ARIA
        // attribute), so a plain conflict-resolution carve-out (global
        // ARIA attribute present, or focusable) is what would restore it,
        // same condition aria-required-parent.js's getRealContextRole
        // and aria-prohibited-children.js already use for the analogous
        // "roleless-but-included" boundary.
        const presRole = aria.getExplicitRole(node);
        if (presRole === 'presentation' || presRole === 'none') {
          let restored = false;
          try {
            restored = !!(getFocusableInfo(node, _ctx, opts) || {}).focusable;
          } catch {}
          if (!restored) {
            for (const attr of GLOBAL_ARIA_ATTRS_FOR_CONTENT_NAME) {
              if (getAttr(node, attr) != null) {
                restored = true;
                break;
              }
            }
          }
          if (!restored) return;
        }

        // aria-labelledby/aria-label take priority over alt per the
        // accname spec (HTML-AAM), so they're checked first: an
        // <img alt="" aria-labelledby="..."> must contribute the
        // referenced text, not nothing, to its parent's content name.
        //
        // Uses getAriaNameInfo (aria only) on purpose, NOT the general
        // getAccessibleNameInfo, since the latter falls back to a native
        // <label>/title, which for an image-like descendant must rank
        // BELOW alt, not above it (otherwise an image's title tooltip would
        // win over its real alt text).
        const ariaName = getAriaNameInfo(node, _ctx, opts);
        if (ariaName && ariaName.present && ariaName.value) {
          parts.push(' ' + ariaName.value + ' ');
          if (flags.indexOf('descendant-name-used:image-aria') === -1)
            flags.push('descendant-name-used:image-aria');
          return;
        }

        // input[type=image] (unlike img/area) is a real, plain
        // labelable form control -- a native <label> association
        // still outranks its alt attribute per accname's
        // element-specific name mapping, so it's checked here,
        // ahead of alt/title, same relative order getAccessibleNameInfo
        // itself uses for every other labelable control.
        if (lower(dom.tagName(node)) === 'input') {
          try {
            const labelInfo = getAssociatedLabelsNameInfo(node, _ctx, opts);
            if (labelInfo.present && labelInfo.value) {
              parts.push(' ' + labelInfo.value + ' ');
              if (flags.indexOf('descendant-name-used:image-label') === -1)
                flags.push('descendant-name-used:image-label');
              return;
            }
          } catch {}
        }

        // alt (even an explicit alt="", a deliberate "decorative,
        // contributes nothing" marker) always outranks title.
        // getTextAlternativeInfo already encodes exactly that
        // precedence: `present` distinguishes a real (possibly
        // empty) alt attribute -- terminal, contributes its
        // (possibly empty) value and nothing else -- from one
        // that's structurally absent, where `value` already
        // carries getTextAlternativeInfo's own title fallback.
        const alt = getTextAlternativeInfo(node, _ctx, opts);
        if (alt && alt.value) {
          const usedFlag = alt.present
            ? 'descendant-alt-used'
            : 'descendant-name-used:image-title-fallback';
          parts.push(' ' + alt.value + ' ');
          if (flags.indexOf(usedFlag) === -1) flags.push(usedFlag);
        }
        return; // image-like elements have no meaningful children to recurse into
      }

      // An SVG element is named by its first <title> child (SVG-AAM), after
      // aria-labelledby and aria-label. The <title> itself is never rendered,
      // so the walk below would skip it: <button><svg><title>Search</title>
      // </svg></button> is named "Search" in browsers.
      const svgTitle = getSvgTitleChildText(node);
      if (svgTitle) {
        const ariaName = getAriaNameInfo(node, _ctx, opts);
        if (ariaName && ariaName.present && ariaName.value) {
          parts.push(' ' + ariaName.value + ' ');
          if (flags.indexOf('descendant-name-used:svg-aria') === -1)
            flags.push('descendant-name-used:svg-aria');
          return;
        }
        parts.push(' ' + svgTitle + ' ');
        if (flags.indexOf('descendant-name-used:svg-title') === -1)
          flags.push('descendant-name-used:svg-title');
        return;
      }

      // An embedded control gives its value, not its name (accname 2C).
      const embedded = getEmbeddedControlText(node);
      if (embedded !== null) {
        if (embedded) parts.push(' ' + embedded + ' ');
        if (flags.indexOf('descendant-embedded-control') === -1)
          flags.push('descendant-embedded-control');
        return;
      }

      const ownName = getAccessibleNameInfo(node, _ctx, opts);
      // A descendant's own name outranks its content for real naming
      // mechanisms (aria-label/aria-labelledby, a native <label>), but not for
      // a bare title: accname orders name-from-content ahead of the title
      // fallback, so a descendant's title may only speak for it when its
      // content is empty. Same precedence the image-like branch above applies
      // to alt; without it, a tooltip silently replaces the visible text of
      // anything named from its content.
      const titleOnlyName = !!(
        ownName &&
        ownName.present &&
        ownName.value &&
        ownName.mechanism === 'title'
      );

      if (ownName && ownName.present && ownName.value && !titleOnlyName) {
        parts.push(' ' + ownName.value + ' ');
        const tag = `descendant-name-used:${ownName.mechanism || 'unknown'}`;
        if (flags.indexOf(tag) === -1) flags.push(tag);
        return; // this descendant speaks for itself; don't also use its content
      }

      if (titleOnlyName) {
        // Content first; keep the title only if the content contributed
        // nothing. A whitespace-only text node pushes a part but no name
        // text, while a non-breaking space is content (accname 2F).
        const before = parts.length;
        walkChildren(node, parts);
        if (!/[^\t\n\f\r ]/.test(parts.slice(before).join(''))) {
          parts.length = before;
          parts.push(' ' + ownName.value + ' ');
          if (flags.indexOf('descendant-name-used:title-fallback') === -1)
            flags.push('descendant-name-used:title-fallback');
        } else if (flags.indexOf('descendant-title-superseded-by-content') === -1) {
          flags.push('descendant-title-superseded-by-content');
        }
        return;
      }

      walkChildren(node, parts);
    }

    // A component whose content no script can read: a custom element with
    // no children and no open shadow root that still renders, the sign of a
    // closed shadow root (attachShadow({ mode: 'closed' }), or declarative
    // shadowrootmode="closed"). The browser names from what is inside it; the
    // name computed here can't, so it is flagged closedContent. It renders
    // when it has a box, or, with no layout to tell (jsdom), when its element
    // is defined.
    function noteClosedContent(node) {
      if (flags.indexOf('closedContent') !== -1 || !isElement(node)) return;
      const name = lower(dom.localName(node));
      if (name.indexOf('-') === -1 || dom.shadowRoot(node)) return;
      for (const kid of flatChildNodes(node)) {
        if (isElement(kid)) return;
        if (dom.nodeType(kid) === 3 && trim(dom.nodeValue(kid) || '')) return;
      }
      let renders;
      try {
        const r = dom.getBoundingClientRect(node);
        renders = !!r && r.width > 0 && r.height > 0;
        if (!renders && !hasLayoutOf(node)) {
          renders = !!__customElementDefinition(dom.defaultView(dom.ownerDocument(node)), name);
        }
      } catch {
        renders = false;
      }
      if (renders) flags.push('closedContent');
    }

    // A child element that isn't inline is set apart by spaces, as browsers
    // set it apart in the name (see getTextBoundaryKind).
    function collectChild(kid, parts) {
      const apart = isElement(kid) && getTextBoundaryKind(kid) !== 'inline';
      if (apart) parts.push(' ');
      collect(kid, parts);
      if (apart) parts.push(' ');
    }

    // A node's ::before, its children, then its ::after; shared by el itself
    // and the title-only branch above, which decides afterwards whether the
    // title was needed.
    function walkChildren(node, parts) {
      noteClosedContent(node);
      const host = !(opts && opts.includeHidden) && contrast.isGeneratedNameHost(node);
      if (host) generated(node, '::before', parts);
      walkKids(node, parts);
      if (host) generated(node, '::after', parts);
    }

    // CSS generated content (accname 2F.ii), set apart by spaces when the
    // pseudo-element is not inline. Never read for a hidden target's subtree.
    let blankGenerated = false;
    function generated(node, pseudo, parts) {
      const gen = contrast.getGeneratedNameText(node, pseudo);
      if (!gen) return;
      if (gen.glyphs && !trim(gen.text)) blankGenerated = true;
      if (!gen.text) return;
      parts.push(gen.block ? ' ' + gen.text + ' ' : gen.text);
      if (flags.indexOf('generated-content-used') === -1) flags.push('generated-content-used');
    }

    function walkKids(node, parts) {
      // A <slot>'s own childNodes are its FALLBACK content only,
      // rendered solely when nothing is assigned to it. When real content
      // IS distributed into it, that's what's exposed to the accessibility
      // tree, and it lives elsewhere in the light DOM, not as this node's
      // children, so prefer assignedNodes() and fall back to childNodes.
      if (
        lower(dom.tagName(node)) === 'slot' &&
        typeof dom.get(node, 'assignedNodes') === 'function'
      ) {
        let assigned;
        try {
          assigned = dom.assignedNodes(node, { flatten: true }) || [];
        } catch {
          assigned = [];
        }
        const kids = assigned.length
          ? assigned
          : dom.childNodes(node)
            ? [...dom.childNodes(node)]
            : [];
        for (const kid of kids) {
          collectChild(kid, parts);
          if (truncated) break;
        }
        return;
      }

      // The flat tree, as the name is computed from what renders: a shadow
      // host's children are its shadow root's, so an icon component's
      // <img alt> or <svg aria-label> names the button that wraps it.
      for (const kid of flatChildNodes(node)) {
        collectChild(kid, parts);
        if (truncated) break;
      }
    }

    const parts = [];
    __nameComputationDepth += 1;
    try {
      walkChildren(el, parts);
    } finally {
      __nameComputationDepth -= 1;
    }

    if (tooDeep) {
      return { present: false, value: '', mechanism: 'none', flags: ['depth-limit'] };
    }
    const raw = parts.join('');
    const value = trim(raw.replace(/\s+/g, ' '));
    // Content of only non-breaking spaces or icon glyphs is not empty
    // (accname 2F returns it), so a title can't name the element.
    if (!value && (blankGenerated || /[^\t\n\f\r ]/.test(raw))) flags.push('blank-content');
    return {
      present: !!value,
      value,
      mechanism: value ? 'content' : 'none',
      flags
    };
  }

  // The name of an element whose role allows name from content (the caller
  // decides that), in accname order: author naming, the content (2F), then
  // title (2I) only when the content is empty. Content of only blank
  // characters is not empty, so it leaves the element unnamed, not titled.
  function getNameFromContentInfo(el, _ctx, opts) {
    const own = getAccessibleNameInfo(el, _ctx, opts);
    if (own && own.present && own.value && own.mechanism !== 'title') return own;
    const content = getContentNameInfo(el, _ctx, opts);
    const blank = !!(content && (content.flags || []).indexOf('blank-content') !== -1);
    if (content && ((content.present && trim(content.value)) || blank)) {
      const flags = (own && own.flags ? own.flags : []).filter((f) => f !== 'title-used');
      for (const f of content.flags || []) flags.push(f);
      if (own && own.mechanism === 'title') flags.push('title-superseded-by-content');
      return blank
        ? { present: false, value: '', mechanism: 'content', flags }
        : { present: true, value: content.value, mechanism: 'content', flags };
    }
    return own;
  }

  // D) Role + focusability helpers
  function getRoleInfo(el, _ctx, opts) {
    const flags = [];
    if (!isElement(el)) return { role: '', source: 'none', flags: ['notElement'] };

    // The first token naming a known role (#91); an attribute naming none
    // leaves the element its implicit role, as if it had none.
    const explicit = aria.getExplicitRole(el);
    if (explicit) {
      if (explicit === 'presentation' || explicit === 'none') flags.push('presentation');
      if (/[\t\n\f\r ]/.test(trim(getAttr(el, 'role')))) flags.push('multiple-roles');
      return { role: explicit, source: 'explicit', flags };
    }

    const allowImplicit = !(opts && opts.disallowImplicit === true);
    if (!allowImplicit) return { role: '', source: 'none', flags };

    // A custom element's default role, from its ElementInternals.
    const internal = aria.getInternalsRole(el);
    if (internal) {
      if (internal === 'presentation' || internal === 'none') flags.push('presentation');
      return { role: internal, source: 'internals', flags };
    }

    const tag = lower(dom.tagName(el));
    const href = tag === 'a' || tag === 'area' ? trim(getAttr(el, 'href')) : '';

    // Minimal implicit mapping (expand later if needed, but keep stable and small).
    // An input's role follows HTML-AAM (aria.getInputRole): a number input
    // is a spinbutton, one with a datalist a combobox, and the password,
    // date, time, color and file inputs have no ARIA role. A select is a
    // listbox with multiple or a size above 1, else a combobox.
    let role = '';
    if ((tag === 'a' || tag === 'area') && href) role = 'link';
    else if (tag === 'button') role = 'button';
    else if (tag === 'summary') role = 'button';
    else if (tag === 'input') role = aria.getInputRole(el);
    else if (tag === 'select') {
      const size = selectSizeOf(el);
      role =
        dom.hasAttribute(el, 'multiple') || (size !== null && size > 1) ? 'listbox' : 'combobox';
    } else if (tag === 'textarea') role = 'textbox';

    if (role) return { role, source: 'implicit', flags };
    return { role: '', source: 'none', flags };
  }

  // Whether an element's role="none" or "presentation" is ignored, as
  // WAI-ARIA's presentational roles conflict resolution has browsers do when
  // the element is focusable or carries a global ARIA attribute: it keeps
  // its implicit role then (an <h1> stays a heading). Chromium does both,
  // but doesn't count the four attributes WAI-ARIA 1.2 deprecates as
  // globals (aria-disabled, aria-errormessage, aria-haspopup,
  // aria-invalid): with only those, the element stays presentational.
  function isPresentationalRoleIgnored(el) {
    if (!isElement(el)) return false;
    const explicit = aria.getExplicitRole(el);
    if (explicit !== 'none' && explicit !== 'presentation') return false;
    if (aria.hasGlobalAriaAttr(el, { exceptDeprecated: true })) return true;
    return getFocusableInfo(el).focusable;
  }

  function getFocusableInfo(el, _ctx, _opts) {
    // Allocation-minimal merge: avoid chained concat() which creates intermediate arrays.
    if (!isElement(el))
      return { focusable: false, tabbable: false, mechanism: 'none', flags: ['notElement'] };

    const pf = getPlatformFocusability(el); // returns focusable + tabbable + mechanism + flags

    // Merge flags deterministically (stable order: local flags, then pf.flags)
    const outFlags = [];
    // (No local flags today; keep structure for forward compatibility without extra allocations.)
    if (pf && Array.isArray(pf.flags) && pf.flags.length) {
      for (let i = 0; i < pf.flags.length; i++) outFlags.push(pf.flags[i]);
    }

    return {
      focusable: !!(pf && pf.focusable),
      tabbable: !!(pf && pf.tabbable),
      mechanism: (pf && pf.mechanism) || 'none',
      flags: outFlags
    };
  }

  // Whether a box's clip leaves nothing of it visible, read from a computed
  // style or from declared values ({ clip, clipPath, position }). It decides
  // the forms visually hidden text uses: an empty `clip: rect()`, which
  // applies only to absolutely positioned boxes, such as rect(0 0 0 0) or the
  // rect(1px, 1px, 1px, 1px) WordPress uses, and a `clip-path` whose insets
  // meet, such as inset(50%), or a circle or ellipse of radius 0. A clip it
  // cannot decide without the box's size (insets in px) counts as not hiding.
  function isEmptyClipRect(value) {
    const m = /^rect\((.*)\)$/i.exec(String(value == null ? '' : value).trim());
    if (!m) return false;
    const edges = m[1].split(/\s*,\s*|\s+/).filter(Boolean);
    if (edges.length !== 4) return false;
    const edge = (v, auto) => (v.toLowerCase() === 'auto' ? auto : parseFloat(v));
    const top = edge(edges[0], -Infinity);
    const right = edge(edges[1], Infinity);
    const bottom = edge(edges[2], Infinity);
    const left = edge(edges[3], -Infinity);
    if ([top, right, bottom, left].some((n) => Number.isNaN(n))) return false;
    return right <= left || bottom <= top;
  }
  function isEmptyClipPath(value) {
    const v = String(value == null ? '' : value)
      .trim()
      .toLowerCase();
    if (/^circle\(\s*0(px|%)?(\s|\)|$)/.test(v)) return true;
    if (/^ellipse\(\s*0(px|%)?\s+0(px|%)?(\s|\)|$)/.test(v)) return true;
    // A polygon of no area: its points all on one line, or all one point,
    // such as polygon(0 0, 0 0, 0 0). Decided where its coordinates are in
    // one unit (or zero), or are all the same point.
    const poly = /^polygon\(\s*(?:(?:nonzero|evenodd)\s*,\s*)?([^)]*)\)/.exec(v);
    if (poly) {
      const points = poly[1].split(',').map((pt) => pt.trim().split(/\s+/));
      if (points.length < 3 || points.some((pt) => pt.length !== 2)) return points.length < 3;
      if (points.every((pt) => pt.join(' ') === points[0].join(' '))) return true;
      const units = new Set();
      const nums = [];
      for (const pt of points) {
        const xy = [];
        for (const c of pt) {
          const n = /^(-?\d*\.?\d+)(%|[a-z]*)$/.exec(c);
          if (!n) return false;
          if (parseFloat(n[1]) !== 0) units.add(n[2] || 'px');
          xy.push(parseFloat(n[1]));
        }
        nums.push(xy);
      }
      if (units.size > 1) return false;
      let area = 0;
      for (let i = 0; i < nums.length; i++) {
        const [x1, y1] = nums[i];
        const [x2, y2] = nums[(i + 1) % nums.length];
        area += x1 * y2 - x2 * y1;
      }
      return Math.abs(area) < 1e-9;
    }
    const m = /^inset\(([^)]*)\)/.exec(v);
    if (!m) return false;
    const parts = m[1]
      .split(/\s+round\s+/)[0]
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (!parts.length || parts.length > 4) return false;
    const pct = [];
    // A percentage, or zero in any unit (0, 0px). Another length depends on
    // the box's size.
    for (const p of parts) {
      const n = /^(-?\d*\.?\d+)(%|[a-z]*)$/.exec(p);
      if (!n || (n[2] !== '%' && parseFloat(n[1]) !== 0)) return false;
      pct.push(parseFloat(n[1]));
    }
    const [top, right = top, bottom = top, left = right] = pct;
    return top + bottom >= 100 || left + right >= 100;
  }
  function isClipHidden(style) {
    if (!style) return false;
    const position = String(style.position == null ? '' : style.position)
      .trim()
      .toLowerCase();
    if ((position === 'absolute' || position === 'fixed') && isEmptyClipRect(style.clip))
      return true;
    return isEmptyClipPath(style.clipPath != null ? style.clipPath : style['clip-path']);
  }

  // The `clip` declared for an element, where the page has no layout (jsdom)
  // and its computed clip reads `auto`: jsdom's CSS parser drops a
  // space-separated rect() (rect(0 0 0 0) computes as auto, and a style
  // rule keeps only its first edge, rect(0px)), the visually hidden pattern
  // most sites use. Read as written, from every style sheet of the
  // element's tree that core can read (getStyleSheets): a <style> element's
  // text, a sheet's text engineOptions.styleSheetTexts gives, the sheets
  // either imports, and, for a sheet with no text to read (one jsdom loaded
  // itself, a constructed one), its rules as parsed. The declaration that
  // applies is the cascade's: the page's own declarations (the browser's
  // style sheet sets no clip), !important first, then the style attribute
  // over any rule, then cascade layers, specificity and order. Only rules
  // whose @media and @supports apply count (cssConditionApplies). null
  // where a browser computed the value, or nothing declares one.
  // A style sheet's text parsed apart from the page, as cssRulesOf parses a
  // supplied one; null where it can't be.
  function __hasImportRule(list) {
    for (let i = 0; i < ((list && list.length) || 0); i++) {
      const r = list[i];
      if (r && (r.type === 3 || (r.constructor && r.constructor.name) === 'CSSImportRule'))
        return true;
    }
    return false;
  }
  function __parsedRulesOf(text) {
    try {
      const view = window || (document && dom.defaultView(document));
      if (view && typeof view.CSSStyleSheet === 'function') {
        const parsed = new view.CSSStyleSheet();
        parsed.replaceSync(text);
        return parsed.cssRules;
      }
      if (document && dom.get(document, 'implementation')) {
        const doc = dom.get(document, 'implementation').createHTMLDocument('');
        const style = dom.createElement(doc, 'style');
        style.textContent = text;
        dom.appendChild(dom.head(doc), style);
        return style.sheet ? style.sheet.cssRules : null;
      }
    } catch {}
    return null;
  }
  // The properties read as declared under jsdom (declaredRules), each by
  // its name in a style sheet; `overflow` and `inset` are shorthands of
  // the ones core reads (expandDeclared).
  const __DECLARED_PROPS = [
    'clip-path',
    'clip',
    'display',
    'visibility',
    'position',
    'opacity',
    'width',
    'height',
    'overflow-x',
    'overflow-y',
    'overflow',
    'content-visibility',
    'pointer-events',
    'inset',
    'left',
    'top',
    'text-indent',
    'transform',
    'scale',
    'contain'
  ];
  const __DECLARED_PREFIX = '--surea11y-declared-';
  const __DECLARED_NAME_RE = new RegExp(
    '(^|[{;\\s])(' + __DECLARED_PROPS.join('|') + ')(\\s*:)',
    'gi'
  );
  // A declaration as the longhands core reads: [[prop, value]].
  function expandDeclared(prop, value) {
    const words = /^(inherit|initial|unset|revert|revert-layer)$/i.test(value)
      ? null
      : value.split(/\s+/).filter(Boolean);
    if (prop === 'overflow') {
      return [
        ['overflow-x', words ? words[0] : value],
        ['overflow-y', words ? words[1] || words[0] : value]
      ];
    }
    if (prop === 'inset') {
      if (!words)
        return [
          ['top', value],
          ['left', value]
        ];
      return [
        ['top', words[0]],
        ['left', words[3] || words[1] || words[0]]
      ];
    }
    return [[prop, value]];
  }
  // Whether jsdom applies a media list: only "all" or "screen" as a whole
  // query, or an empty list (its evaluateMediaList).
  function jsdomMediaApplies(ruleOrSheet) {
    try {
      const media = ruleOrSheet && ruleOrSheet.media;
      const items = [];
      for (let i = 0; media && i < media.length; i++) items.push(String(media[i]).trim());
      return !items.length || items.some((q) => q === 'all' || q === 'screen');
    } catch {
      return true;
    }
  }
  const __declaredRulesByRoot = new WeakMap();
  // The declarations of __DECLARED_PROPS in a root's sheets, in cascade
  // order: [{ selector, prop, value, important, layer, order, jsdom, media }],
  // `layer` a list of indices (each layer's place among its siblings, in
  // the order they are first named), [] outside any layer. `jsdom`: jsdom's
  // own getComputedStyle applies the rule (a top-level rule of a document
  // sheet it read, one in a top-level @media it applies, or a top-level one
  // of a sheet that sheet imports); `media`: every @media around it is one
  // jsdom applies. A rule under @container is left out: without a layout
  // there is no container to query. Once per root.
  function declaredRules(root) {
    if (__declaredRulesByRoot.has(root)) return __declaredRulesByRoot.get(root);
    const rules = [];
    let order = 0;
    // Layer names, dotted from the outermost, to their indices.
    const layerPaths = new Map();
    let anonymous = 0;
    const layerOf = (parent, name) => {
      const parentName = parent.name;
      const full = name ? (parentName ? parentName + '.' + name : name) : null;
      const key = full || '\u0000anonymous' + anonymous++;
      if (!layerPaths.has(key)) {
        const siblings = [...layerPaths.values()].filter(
          (l) => l.path.length === parent.path.length + 1 && l.parent === parentName
        ).length;
        layerPaths.set(key, { path: parent.path.concat(siblings), parent: parentName, name: full });
      }
      const l = layerPaths.get(key);
      return { path: l.path, name: full || key };
    };
    const NO_LAYER = { path: [], name: '' };
    const NOT_JSDOM = { top: false, jsdom: false, media: true };
    // ctx: { top: at the top level of a sheet jsdom reads, jsdom: jsdom
    // applies a style rule here, media: as above }.
    const walk = (list, layer, fromText, imports, base, depth, ctx) => {
      const n = (list && list.length) || 0;
      let importIndex = 0;
      for (let i = 0; i < n && depth < 10; i++) {
        const rule = list[i];
        if (!rule) continue;
        const kind = (rule.constructor && rule.constructor.name) || '';
        if (typeof rule.selectorText === 'string' && rule.style) {
          // A nested style rule's selector is relative to its parent's:
          // not followed.
          for (const name of __DECLARED_PROPS) {
            const prop = fromText ? __DECLARED_PREFIX + name : name;
            const value = String(rule.style.getPropertyValue(prop) || '').trim();
            if (!value) continue;
            const important = rule.style.getPropertyPriority(prop) === 'important';
            for (const [longhand, v] of expandDeclared(name, value)) {
              rules.push({
                selector: rule.selectorText,
                prop: longhand,
                value: v,
                important,
                layer: layer.path,
                order: order++,
                jsdom: ctx.jsdom,
                media: ctx.media
              });
            }
          }
        } else if (kind === 'CSSImportRule' || rule.type === 3) {
          const own = imports ? imports[importIndex] : rule;
          importIndex++;
          if (!cssConditionApplies(rule)) continue;
          const name = typeof rule.layerName === 'string' ? rule.layerName : null;
          const inner = name === null ? layer : layerOf(layer, name);
          // jsdom applies an imported sheet's top-level rules, whatever
          // its layer.
          const media = jsdomMediaApplies(rule);
          const innerCtx = {
            top: false,
            jsdom: ctx.top && ctx.jsdom && media,
            media: ctx.media && media
          };
          let sheet = null;
          try {
            sheet = own ? own.styleSheet : null;
          } catch {}
          if (sheet) walkSheet(sheet, inner, depth + 1, innerCtx);
          else {
            let href = '';
            try {
              href = new URL(String(rule.href || ''), base).href;
            } catch {}
            const text = href ? suppliedTextFor(href) : null;
            if (text != null)
              walkText(text, href, null, inner, depth + 1, { ...innerCtx, jsdom: false });
          }
        } else if (kind === 'CSSLayerStatementRule') {
          for (const name of rule.nameList || []) layerOf(layer, String(name));
        } else if (kind === 'CSSLayerBlockRule') {
          walk(
            rule.cssRules,
            layerOf(layer, rule.name ? String(rule.name) : ''),
            fromText,
            null,
            base,
            depth + 1,
            { ...NOT_JSDOM, media: ctx.media }
          );
        } else if (kind === 'CSSMediaRule' || rule.type === 4) {
          if (!cssConditionApplies(rule)) continue;
          const media = jsdomMediaApplies(rule);
          walk(rule.cssRules, layer, fromText, null, base, depth + 1, {
            top: false,
            jsdom: ctx.top && ctx.jsdom && media,
            media: ctx.media && media
          });
        } else if (kind === 'CSSSupportsRule' || rule.type === 12) {
          if (cssConditionApplies(rule))
            walk(rule.cssRules, layer, fromText, null, base, depth + 1, {
              ...NOT_JSDOM,
              media: ctx.media
            });
        }
      }
    };
    // A sheet's text, with each declaration read renamed to a custom
    // property, which the parser keeps as written. `imports`: the page's own
    // @import rules of the sheet, which have the imported sheets.
    const walkText = (text, base, imports, layer, depth, ctx) => {
      const renamed = String(text).replace(__DECLARED_NAME_RE, '$1' + __DECLARED_PREFIX + '$2$3');
      const parsed = __parsedRulesOf(renamed);
      // A parser that drops @import (jsdom 31, as a constructed sheet does
      // in a browser): the page's own import rules, which come first.
      if (imports && imports.length && !__hasImportRule(parsed))
        walk(imports, layer, false, null, base, depth, ctx);
      walk(parsed, layer, true, imports, base, depth, ctx);
    };
    const walkSheet = (sheet, layer, depth, ctx) => {
      if (!sheet || depth > 10 || !cssConditionApplies(sheet)) return;
      const owner = sheet.ownerNode;
      const href = typeof sheet.href === 'string' ? sheet.href : '';
      const base = href || (document && dom.get(document, 'baseURI')) || '';
      let text = null;
      if (owner && String(dom.localName(owner) || '').toLowerCase() === 'style')
        text = String(dom.get(owner, 'textContent') || '');
      else if (href) text = suppliedTextFor(href);
      let own;
      try {
        own = sheet.cssRules;
      } catch {
        own = null;
      }
      // A sheet jsdom has no rules of (a link it didn't load, whose text
      // the run supplies) is one it applies nothing from.
      const read = !!own && own.length > 0;
      const sheetCtx = read
        ? { ...ctx, media: ctx.media && jsdomMediaApplies(sheet) }
        : { ...ctx, jsdom: false };
      if (read && !jsdomMediaApplies(sheet)) sheetCtx.jsdom = false;
      if (text != null) {
        const imports = own
          ? [...own].filter(
              (r) =>
                r && (r.type === 3 || (r.constructor && r.constructor.name) === 'CSSImportRule')
            )
          : null;
        walkText(text, base, imports, layer, depth, sheetCtx);
      } else {
        walk(cssRulesOf(sheet), layer, false, null, base, depth, sheetCtx);
      }
    };
    // jsdom's getComputedStyle reads the document's own sheets: not a
    // shadow root's, nor adopted ones.
    let docSheets = [];
    try {
      docSheets = root && dom.nodeType(root) === 9 ? [...(dom.get(root, 'styleSheets') || [])] : [];
    } catch {}
    for (const { sheet, root: r } of getStyleSheets()) {
      if (r !== root) continue;
      const read = docSheets.includes(sheet);
      walkSheet(sheet, NO_LAYER, 0, { top: read, jsdom: read, media: true });
    }
    __declaredRulesByRoot.set(root, rules);
    return rules;
  }
  // The rules of a root's sheets that declare a clip (declaredRules).
  const __declaredClipRulesByRoot = new WeakMap();
  function declaredClipRules(root) {
    if (!__declaredClipRulesByRoot.has(root))
      __declaredClipRulesByRoot.set(
        root,
        declaredRules(root).filter((r) => r.prop === 'clip')
      );
    return __declaredClipRulesByRoot.get(root);
  }
  // Which of two declarations the cascade applies: each { important,
  // inline, layer, specificity, order }; true when `a` wins over `b`.
  function __clipDeclWins(a, b) {
    if (a.important !== b.important) return a.important;
    if (a.inline !== b.inline) return a.inline;
    // Cascade layers: for normal declarations a later layer wins, and
    // declarations outside any layer (or directly in a layer, over its
    // sublayers) win over those in one; !important reverses both.
    const la = a.layer;
    const lb = b.layer;
    let layerCmp = 0;
    for (let i = 0; i < Math.max(la.length, lb.length) && !layerCmp; i++) {
      if (i >= la.length) layerCmp = 1;
      else if (i >= lb.length) layerCmp = -1;
      else if (la[i] !== lb[i]) layerCmp = la[i] > lb[i] ? 1 : -1;
    }
    if (layerCmp) return a.important ? layerCmp < 0 : layerCmp > 0;
    if (a.specificity !== b.specificity) return a.specificity > b.specificity;
    return a.order > b.order;
  }
  function declaredClipOf(el, cs) {
    try {
      const computed = String((cs && cs.clip) || '')
        .trim()
        .toLowerCase();
      if (computed && computed !== 'auto') return null;
      const doc = dom.ownerDocument(el);
      if (!doc) return null;
      if (!__layoutByDoc.has(doc)) __layoutByDoc.set(doc, hasLayoutOf(el));
      if (__layoutByDoc.get(doc)) return null;
      let best = null;
      const consider = (decl) => {
        if (!best || __clipDeclWins(decl, best)) best = decl;
      };
      // The style attribute: its last declaration of each importance.
      let n = 0;
      for (const m of String(getAttr(el, 'style') || '').matchAll(
        /(?:^|;)\s*clip\s*:\s*([^;]+)/gi
      )) {
        const important = /!\s*important\s*$/i.test(m[1]);
        consider({
          value: m[1].replace(/!\s*important\s*$/i, '').trim(),
          important,
          inline: true,
          layer: [],
          specificity: 0,
          order: n++
        });
      }
      const root = dom.getRootNode(el);
      for (const rule of root ? declaredClipRules(root) : []) {
        // Only a rule that could still win is matched.
        if (best && best.important && (best.inline || !rule.important)) continue;
        const specificity = contrast.matchedSpecificity(el, rule.selector);
        if (specificity < 0) continue;
        consider({ ...rule, inline: false, specificity });
      }
      return best ? best.value : null;
    } catch {
      return null;
    }
  }
  // isClipHidden for an element, with its declared clip where jsdom lost it.
  function isElementClipHidden(el, cs) {
    if (isClipHidden(cs)) return true;
    const clip = declaredClipOf(el, cs);
    return !!clip && isClipHidden({ position: cs && cs.position, clip, clipPath: '' });
  }

  // Under jsdom, the properties core reads to tell whether an element is
  // shown, with the cascade jsdom's getComputedStyle leaves out applied:
  // it reads no rule inside @layer, @supports or @container, nor one
  // nested in another at-rule, so a Tailwind v4 page's `hidden` and
  // `sr-only`, in @layer utilities, hid nothing there. Where the
  // declaration that wins the cascade for el (declaredRules: !important,
  // the style attribute, layers, specificity, order) is one jsdom left
  // out, its value stands in for jsdom's; where one jsdom read wins, or
  // none is declared, jsdom's value is right. @media is taken as jsdom
  // takes it (only "all" and "screen" apply), so a page's rules count the
  // same whether they are in a layer or not. visibility, pointer-events
  // and text-indent are inherited: an element that declares none takes
  // its parent's. Only the document's own tree, as jsdom styles it.
  const __INHERITED_DECLARED = new Set(['visibility', 'pointer-events', 'text-indent']);
  const __INITIAL_DECLARED = {
    display: 'inline',
    visibility: 'visible',
    position: 'static',
    'clip-path': 'none',
    opacity: '1',
    width: 'auto',
    height: 'auto',
    'overflow-x': 'visible',
    'overflow-y': 'visible',
    'content-visibility': 'visible',
    'pointer-events': 'auto',
    left: 'auto',
    top: 'auto',
    'text-indent': '0px',
    transform: 'none',
    scale: 'none',
    contain: 'none'
  };
  const __layeredIndexByDoc = new WeakMap();
  // The rules that could win over what jsdom computed, indexed by what
  // their selectors need (selectorIndex); null where no rule jsdom left
  // out declares one of the properties.
  function layeredIndexOf(doc) {
    if (__layeredIndexByDoc.has(doc)) return __layeredIndexByDoc.get(doc);
    let out = null;
    try {
      // Applied by the engine itself.
      if (__currentCssom(doc)) {
        __layeredIndexByDoc.set(doc, null);
        return null;
      }
      const records = declaredRules(doc).filter((r) => r.media && r.prop !== 'clip');
      if (records.some((r) => !r.jsdom)) {
        const bySelector = new Map();
        for (const r of records) {
          if (!bySelector.has(r.selector)) bySelector.set(r.selector, []);
          bySelector.get(r.selector).push(r);
        }
        const selectors = [...bySelector.keys()];
        const parts = [];
        const partOwner = [];
        selectors.forEach((sel, i) => {
          for (const part of contrast.splitSelectorList(sel)) {
            parts.push(part);
            partOwner.push(i);
          }
        });
        out = {
          selectors,
          bySelector,
          partOwner,
          index: selectorIndex(parts),
          inherited: records.some((r) => !r.jsdom && __INHERITED_DECLARED.has(r.prop))
        };
      }
    } catch {
      out = null;
    }
    __layeredIndexByDoc.set(doc, out);
    return out;
  }
  // el's own winning declaration of each property: Map prop -> decl.
  function __declaredWinners(el, idx) {
    const best = new Map();
    const consider = (decl) => {
      const cur = best.get(decl.prop);
      if (!cur || __clipDeclWins(decl, cur)) best.set(decl.prop, decl);
    };
    let n = 0;
    for (const m of String(getAttr(el, 'style') || '').matchAll(
      /(?:^|;)\s*([a-z-]+)\s*:\s*([^;]+)/gi
    )) {
      const name = m[1].toLowerCase();
      if (!__DECLARED_PROPS.includes(name) || name === 'clip') continue;
      const important = /!\s*important\s*$/i.test(m[2]);
      const value = m[2].replace(/!\s*important\s*$/i, '').trim();
      for (const [prop, v] of expandDeclared(name, value)) {
        consider({
          prop,
          value: v,
          important,
          inline: true,
          jsdom: true,
          layer: [],
          specificity: 0,
          order: n++
        });
      }
    }
    const seen = new Set();
    for (const i of idx.index.candidates(el)) {
      const s = idx.partOwner[i];
      if (seen.has(s)) continue;
      seen.add(s);
      const selector = idx.selectors[s];
      const specificity = contrast.matchedSpecificity(el, selector);
      if (specificity < 0) continue;
      for (const r of idx.bySelector.get(selector)) consider({ ...r, inline: false, specificity });
    }
    return best;
  }
  const __layeredOverridesCache = new WeakMap();
  // Map prop -> value that replaces jsdom's for el, or null.
  function layeredOverridesOf(el) {
    if (__layeredOverridesCache.has(el)) return __layeredOverridesCache.get(el);
    let doc;
    try {
      doc = dom.ownerDocument(el);
      if (!doc || dom.getRootNode(el) !== doc) doc = null;
    } catch {
      doc = null;
    }
    const idx = doc ? layeredIndexOf(doc) : null;
    if (!idx) {
      __layeredOverridesCache.set(el, null);
      return null;
    }
    // Elements up to the nearest one with an answer, when an inherited
    // property may come down from above; their answers are worked out
    // from the top.
    const path = [el];
    if (idx.inherited) {
      for (
        let p = dom.parentElement(el);
        p && !__layeredOverridesCache.has(p);
        p = dom.parentElement(p)
      )
        path.push(p);
    }
    const view = window || dom.defaultView(doc);
    for (let k = path.length - 1; k >= 0; k--) {
      const node = path[k];
      const parent = dom.parentElement(node);
      const fromParent = parent ? __layeredOverridesCache.get(parent) || null : null;
      // A property's value on the parent, as corrected here.
      const parentValue = (prop) => {
        if (fromParent && fromParent.has(prop)) return fromParent.get(prop);
        if (!parent) return __INITIAL_DECLARED[prop];
        try {
          return String(view.getComputedStyle(parent).getPropertyValue(prop) || '');
        } catch {
          return null;
        }
      };
      let out = null;
      const set = (prop, value) => {
        if (value == null || value === '') return;
        if (!out) out = new Map();
        out.set(prop, value);
      };
      let winners;
      try {
        winners = __declaredWinners(node, idx);
      } catch {
        winners = new Map();
      }
      for (const [prop, decl] of winners) {
        if (decl.jsdom) continue;
        const v = String(decl.value);
        const kw = v.toLowerCase();
        if (kw === 'inherit' || (kw === 'unset' && __INHERITED_DECLARED.has(prop)))
          set(prop, parentValue(prop));
        else if (kw === 'initial' || kw === 'unset') set(prop, __INITIAL_DECLARED[prop]);
        // revert, revert-layer, var() and env() can't be resolved here:
        // jsdom's value stays.
        else if (kw === 'revert' || kw === 'revert-layer' || /\b(var|env|attr)\(/i.test(v))
          continue;
        else set(prop, v);
      }
      if (fromParent) {
        for (const [prop, value] of fromParent) {
          if (__INHERITED_DECLARED.has(prop) && !winners.has(prop)) set(prop, value);
        }
      }
      __layeredOverridesCache.set(node, out);
    }
    return __layeredOverridesCache.get(el);
  }
  // jsdom's computed style with the overrides read in its place, through
  // every way core reads it (cs.visibility, cs['clip-path'],
  // getPropertyValue).
  function withLayeredOverrides(cs, overrides) {
    const byName = new Map();
    for (const [prop, value] of overrides) {
      byName.set(prop, value);
      byName.set(
        prop.replace(/-([a-z])/g, (m, c) => c.toUpperCase()),
        value
      );
    }
    if (overrides.has('overflow-x') || overrides.has('overflow-y')) {
      const x = byName.get('overflow-x') || String(cs.overflowX || '');
      const y = byName.get('overflow-y') || String(cs.overflowY || '');
      byName.set('overflow', x === y ? x : x + ' ' + y);
    }
    // Every element of a page with a presentational hint gets one, and the
    // rules read its properties over and over: each is read from the style
    // below once (jsdom's computed style is a snapshot, which computedStyle
    // keeps for the scan), and each method bound once.
    const getPropertyValue = (name) => {
      const k = String(name).toLowerCase();
      return byName.has(k) ? byName.get(k) : cs.getPropertyValue(name);
    };
    const seen = new Map();
    return new Proxy(cs, {
      get(target, key) {
        const own = byName.get(key);
        if (own !== undefined) return own;
        if (key === 'getPropertyValue') return getPropertyValue;
        let b = seen.get(key);
        if (b !== undefined) return b;
        const v = Reflect.get(target, key, target);
        seen.set(key, (b = typeof v === 'function' ? v.bind(target) : v));
        return b;
      }
    });
  }

  // An element's containing block: the box its position is resolved
  // against, and whose overflow can clip it (CSS Position 3, CSS Overflow 3:
  // a box clips content "whose containing block is the box or a descendant
  // of it"). For a static, relative or sticky box, its parent box; for an
  // absolutely positioned one, the nearest positioned ancestor or one that
  // holds fixed boxes; for a fixed one, the nearest ancestor holding fixed
  // boxes (a transform, perspective, filter, transform-style: preserve-3d,
  // contain: paint or layout, content-visibility: auto, or a will-change
  // of those; on an inline box, only a filter); null for the viewport, and
  // for an element in the top layer. A box with display: contents has no
  // box and is passed over. The walk follows the flat tree.
  function holdsFixedBoxes(cs, el) {
    const set = (v) => !!v && String(v) !== 'none';
    // On an inline box only a filter holds them: transforms, perspective
    // and containment don't apply to it, as Chromium lays them out.
    if (el && isInlineBox(el, cs))
      return (
        set(cs.filter) ||
        set(cs.backdropFilter) ||
        /\b(filter|backdrop-filter)\b/.test(String(cs.willChange || ''))
      );
    return (
      set(cs.transform) ||
      set(cs.translate) ||
      set(cs.rotate) ||
      set(cs.scale) ||
      set(cs.perspective) ||
      set(cs.filter) ||
      set(cs.backdropFilter) ||
      String(cs.transformStyle || '') === 'preserve-3d' ||
      /\b(paint|layout|strict|content)\b/.test(String(cs.contain || '')) ||
      String(cs.contentVisibility || '') === 'auto' ||
      /\b(transform|perspective|filter|contain)\b/.test(String(cs.willChange || ''))
    );
  }
  const __containingBlockCache = new WeakMap();
  // Whether el is in the top layer (a modal dialog, an open popover, a
  // fullscreen element), laid out against the viewport whatever is around
  // it: no ancestor's overflow, transform or containment holds or clips it.
  function inTopLayer(el) {
    if (!__topLayerOnPage()) return false;
    for (const selector of [':modal', ':popover-open', ':fullscreen']) {
      try {
        if (dom.matches(el, selector)) return true;
      } catch {
        // a selector the engine doesn't know
      }
    }
    return false;
  }
  // Whether el is in the top layer, asked by the walks that apply the
  // paint effects of an element's ancestors (opacity, clip, clip-path,
  // filter, mask, a transform): the top layer paints el apart from them, so
  // none of theirs above el reaches it or what it holds, while el's own
  // and those below it still do. Only display: none above it still hides
  // it.
  function paintsInTopLayer(el) {
    return isElement(el) && inTopLayer(el);
  }
  // Whether the page has anything in the top layer at all: asked once per
  // run, so on most pages each step of a walk costs a read.
  function __topLayerOnPage() {
    let any;
    try {
      any = __domSharedCache.topLayerOnPage;
    } catch {
      any = undefined;
    }
    if (any === undefined) {
      any = false;
      for (const root of documentRoots()) {
        for (const selector of [':modal', ':popover-open', ':fullscreen']) {
          try {
            if (dom.querySelector(root, selector)) any = true;
          } catch {
            // a selector the engine doesn't know
          }
        }
        if (any) break;
      }
      try {
        __domSharedCache.topLayerOnPage = any;
      } catch {}
    }
    return any;
  }
  function containingBlockOf(el) {
    if (!isElement(el)) return null;
    if (__containingBlockCache.has(el)) return __containingBlockCache.get(el);
    const position = String((computedStyle(el) || {}).position || 'static');
    let found = null;
    if (inTopLayer(el)) {
      __containingBlockCache.set(el, null);
      return null;
    }
    for (let a = composedParent(el), i = 0; a && i < 100000; a = composedParent(a), i++) {
      // A shadow root has no box: what is at the top of its tree is laid
      // out in its host's.
      if (dom.nodeType(a) === 11) continue;
      if (!isElement(a)) break;
      const cs = computedStyle(a) || {};
      if (cs.display === 'contents') continue;
      if (
        position === 'absolute' &&
        (cs.position || 'static') === 'static' &&
        !holdsFixedBoxes(cs, a)
      )
        continue;
      if (position === 'fixed' && !holdsFixedBoxes(cs, a)) continue;
      found = a;
      break;
    }
    __containingBlockCache.set(el, found);
    return found;
  }

  // The axes on which a box clips what its containing-block chain runs
  // through (containingBlockOf), as { x, y }, or null when it clips neither:
  // an overflow other than visible, contain: paint (content, strict), or
  // content-visibility: auto, which implies paint containment. None of
  // them applies to an inline box or to display: contents, whose computed
  // values still read as declared and whose clientWidth is 0, so a check
  // that takes the computed value alone finds a clip that isn't there.
  // Only what lies on a clipping box's containing-block chain is clipped:
  // an absolutely positioned box set against a box outside it, or a fixed
  // one, escapes it.
  const REPLACED_CLIPPING = new Set([
    'svg',
    'img',
    'video',
    'canvas',
    'iframe',
    'embed',
    'audio',
    'input',
    'textarea',
    'select'
  ]);
  // Whether el is laid out as a non-atomic inline box (display: inline or
  // ruby, and not made a block): the box overflow, paint containment and
  // transforms don't apply to. Absolute and fixed positioning, floats and
  // being a flex or grid item make a box a block (CSS 2 9.7, CSS Display
  // 3), which a browser's computed display shows and jsdom's doesn't. A
  // replaced element is no inline box of its own content.
  function isInlineBox(el, cs) {
    if (!isElement(el)) return false;
    const s = cs || computedStyle(el) || {};
    const display = lower(String(s.display || '').trim());
    if (display !== 'inline' && display.indexOf('ruby') !== 0) return false;
    if (REPLACED_CLIPPING.has(lower(String(dom.localName(el) || '')))) return false;
    const pos = lower(String(s.position || ''));
    const float = lower(String(s.cssFloat || s.float || ''));
    if (pos === 'absolute' || pos === 'fixed' || (!!float && float !== 'none')) return false;
    // A flex or grid item: the child of a flex or grid container,
    // display: contents in between passed over.
    let parent = composedParent(el);
    for (let i = 0; parent && i < 100; i++) {
      if (dom.nodeType(parent) === 11) {
        parent = composedParent(parent);
        continue;
      }
      if (!isElement(parent)) break;
      const pd = lower(String((computedStyle(parent) || {}).display || ''));
      if (pd !== 'contents') return !/(^|-)(flex|grid)$/.test(pd);
      parent = composedParent(parent);
    }
    return true;
  }
  // The axes on which a box clips what its containing-block chain runs
  // through (containingBlockOf), as { x, y }, or null when it clips neither:
  // an overflow other than visible, contain: paint (content, strict), or
  // content-visibility: auto, which implies paint containment. None of
  // them applies to an inline box (isInlineBox) or to display: contents,
  // whose computed values still read as declared and whose clientWidth is
  // 0, so a check that takes the computed value alone finds a clip that
  // isn't there. An <svg> clips what it draws to its viewport (overflow:
  // hidden by default), whatever its display; an <object> showing its
  // fallback lays its children out as an inline box. Only what lies on a
  // clipping box's containing-block chain is clipped: an absolutely
  // positioned box set against a box outside it, or a fixed one, escapes it.
  function overflowClipAxes(el, cs) {
    if (!isElement(el)) return null;
    const s = cs || computedStyle(el) || {};
    const on = (v) => !!v && v !== 'visible' && lower(String(v)) !== 'visible';
    const contain = s.contain;
    const paint =
      (!!contain && contain !== 'none' && /\b(paint|strict|content)\b/.test(String(contain))) ||
      String(s.contentVisibility || '') === 'auto';
    const x = paint || on(s.overflowX);
    const y = paint || on(s.overflowY);
    // Asked before the display, which most elements then don't need read.
    if (!x && !y) return null;
    const display = lower(String(s.display || '').trim());
    if (!display || display === 'none' || display === 'contents') return null;
    if (isInlineBox(el, s)) return null;
    return { x, y };
  }
  // Where a box that clips its overflow clips it, as how far each side of
  // its clip edge lies past its border box, { l, t, r, b } in CSS px:
  // negative where the edge lies inside it. The edge is the padding box, so
  // a side clipping its overflow is at minus its border width: text over an
  // 8px border, past the padding box, is cut. overflow-clip-margin, with
  // overflow: clip on both axes or under paint containment, moves it out
  // from the box it names (the padding box by default, or the content box
  // or the border box). Chromium shows the margin nowhere else: with
  // overflow-x: clip and overflow-y: visible, text 10px past the right edge
  // of a box with a 20px margin is cut. 0 on a side that clips nothing.
  function overflowClipOutset(el, cs) {
    const none = { l: 0, t: 0, r: 0, b: 0 };
    const s = cs || computedStyle(el) || {};
    const axes = overflowClipAxes(el, s);
    if (!axes) return none;
    const pxOf = (v) => Number.parseFloat(v) || 0;
    const border = (side) => pxOf(s['border' + side + 'Width']);
    const paint =
      /\b(paint|strict|content)\b/.test(String(s.contain || '')) ||
      String(s.contentVisibility || '') === 'auto';
    const clipsBoth =
      lower(String(s.overflowX)) === 'clip' && lower(String(s.overflowY)) === 'clip';
    const raw = String(s.overflowClipMargin || '').trim();
    const margin = (paint || clipsBoth) && raw && raw !== '0px';
    let out = (side) => -border(side);
    if (margin) {
      const parts = raw.split(/\s+/);
      const boxWord = parts.find((v) => /^(content|padding|border)-box$/.test(v)) || 'padding-box';
      const lengthPart = parts.find((v) => /^-?[\d.]+px$/.test(v));
      const len = lengthPart ? Math.max(0, Number.parseFloat(lengthPart)) : 0;
      const inset = (side) => {
        if (boxWord === 'border-box') return 0;
        return boxWord === 'padding-box' ? border(side) : border(side) + pxOf(s['padding' + side]);
      };
      out = (side) => len - inset(side);
    }
    return {
      l: axes.x ? out('Left') : 0,
      r: axes.x ? out('Right') : 0,
      t: axes.y ? out('Top') : 0,
      b: axes.y ? out('Bottom') : 0
    };
  }
  // The size of the window a clip margin opens, { w, h } in CSS px, from
  // the computed size (box-sizing), padding and borders and where the clip
  // edge lies from the border box (overflowClipOutset); null where no clip
  // margin shows, on any side: callers keep their own reading of the
  // padding box then. A 1px box with a 3px margin opens a 7px window.
  function overflowClipWindow(el, cs) {
    const s = cs || computedStyle(el) || {};
    const o = overflowClipOutset(el, s);
    const px = (v) => Number.parseFloat(v) || 0;
    const shows = (out, side) => Math.abs(out + px(s['border' + side + 'Width'])) > 0.01;
    if (!shows(o.l, 'Left') && !shows(o.r, 'Right') && !shows(o.t, 'Top') && !shows(o.b, 'Bottom'))
      return null;
    const content = lower(String(s.boxSizing || '')) !== 'border-box';
    const extra = (a, b) =>
      content
        ? px(s['padding' + a]) +
          px(s['padding' + b]) +
          px(s['border' + a + 'Width']) +
          px(s['border' + b + 'Width'])
        : 0;
    return {
      w: px(s.width) + extra('Left', 'Right') + o.l + o.r,
      h: px(s.height) + extra('Top', 'Bottom') + o.t + o.b
    };
  }
  // The rect a box clips its overflow to, given its border box `r`
  // (overflowClipOutset); r itself where the box clips nothing.
  function overflowClipRect(el, cs, r) {
    if (!r) return r;
    const o = overflowClipOutset(el, cs);
    if (!o.l && !o.t && !o.r && !o.b) return r;
    const left = r.left - o.l;
    const top = r.top - o.t;
    const right = r.right + o.r;
    const bottom = r.bottom + o.b;
    return { left, top, right, bottom, width: right - left, height: bottom - top };
  }

  // Whether an element's box is drawn so that nothing in it can be seen,
  // though it is rendered and stays in the accessibility tree: fully
  // transparent, clipped away (clip or clip-path), or at most 1x1 px with its
  // overflow hidden -- the "screen-reader-only" patterns. Applies to the
  // whole subtree. jsdom neither computes clip nor keeps its value intact, so
  // there the clip is read as declared (declaredClipOf), and a clip-path in
  // the style attribute too. `opts.ignoreOpacity`
  // leaves transparency out, for a rule about content a script may fade in.
  function isVisuallyHidden(el, opts) {
    if (!isElement(el)) return false;
    const cs = computedStyle(el) || {};
    const opacity = Number.parseFloat(cs.opacity);
    const ignoreOpacity = !!(opts && opts.ignoreOpacity === true);
    if (!ignoreOpacity && Number.isFinite(opacity) && opacity <= 0.0001) return true;
    if (isElementClipHidden(el, cs)) return true;
    const declared = String(getAttr(el, 'style') || '');
    if (declared) {
      const clipPath = /(?:^|;)\s*clip-path\s*:\s*([^;]+)/i.exec(declared);
      if (
        clipPath &&
        isClipHidden({ position: cs.position, clip: '', clipPath: clipPath[1].trim() })
      )
        return true;
    }
    const overflow = lower(cs.overflow || '');
    if (/hidden|clip/.test(overflow) && overflowClipAxes(el, cs)) {
      const w = /^-?[\d.]+px$/.test(String(cs.width || '').trim())
        ? Number.parseFloat(cs.width)
        : NaN;
      const h = /^-?[\d.]+px$/.test(String(cs.height || '').trim())
        ? Number.parseFloat(cs.height)
        : NaN;
      if (w <= 1 && h <= 1) {
        // With overflow: clip, overflow-clip-margin shows the content past
        // the box, so a 1px box with a 200px margin hides none of it. A
        // window smaller than a line of text shows nothing readable: a 3px
        // margin leaves 7px, where Chromium draws no glyph of 16px text.
        // The window is the border box moved to the clip edge on each side
        // (overflowClipOutset); width and height are the content box's
        // unless box-sizing is border-box.
        const o = overflowClipOutset(el, cs);
        const pxOf = (v) => Number.parseFloat(v) || 0;
        const content = lower(cs.boxSizing || '') !== 'border-box';
        const extra = (a, b) =>
          content
            ? pxOf(cs['padding' + a]) +
              pxOf(cs['padding' + b]) +
              pxOf(cs['border' + a + 'Width']) +
              pxOf(cs['border' + b + 'Width'])
            : 0;
        const line = Number.parseFloat(cs.fontSize) || 16;
        const winW = w + extra('Left', 'Right') + o.l + o.r;
        const winH = h + extra('Top', 'Bottom') + o.t + o.b;
        if (winW < line || winH < line) return true;
      }
    }
    return false;
  }

  function getVisibilityHintsInfo(el, _ctx, _opts) {
    // Deterministic, style-only visibility hints for triage.
    // Does NOT decide eligibility; checks decide outcomes.
    // Uses computedStyle() which is already scope-cached.

    if (!isElement(el)) return { hints: [], metrics: {}, flags: ['notElement'] };

    // Cache per element per run
    try {
      if (__visibilityHintsCache && __visibilityHintsCache.has(el)) {
        __perfInc('visibilityHints.hit');
        const c = __visibilityHintsCache.get(el);
        if (c && typeof c === 'object') {
          return {
            hints: Array.isArray(c.hints) ? c.hints.slice(0) : [],
            metrics: c.metrics && typeof c.metrics === 'object' ? { ...c.metrics } : {},
            flags: Array.isArray(c.flags) ? c.flags.slice(0) : []
          };
        }
      }
    } catch {
      // ignore
    }

    __perfInc('visibilityHints.miss');

    const hints = [];
    const metrics = {};
    const flags = [];

    const cs = computedStyle(el) || {};

    // opacity:0
    try {
      const raw = cs.opacity != null ? String(cs.opacity).trim() : '';
      const op = raw ? Number.parseFloat(raw) : 1;
      if (Number.isFinite(op)) metrics.opacity = op;
      if (Number.isFinite(op) && op <= 0.0001) hints.push('opacityZero');
    } catch {
      flags.push('opacity-parse-failed');
    }

    // clip / clip-path
    try {
      const computedClip = cs.clip != null ? String(cs.clip).trim() : '';
      const declaredClip = declaredClipOf(el, cs);
      const clip = declaredClip || computedClip;
      const clipPath = cs.clipPath != null ? String(cs.clipPath).trim() : '';

      if (isElementClipHidden(el, cs)) hints.push('clipped');

      if (clip) metrics.clip = clip;
      if (clipPath) metrics.clipPath = clipPath;
    } catch {
      flags.push('clip-parse-failed');
    }

    // zero-size + overflow hidden/clip
    try {
      const wv = cs.width != null ? String(cs.width).trim() : '';
      const hv = cs.height != null ? String(cs.height).trim() : '';
      const ov = cs.overflow != null ? String(cs.overflow).trim().toLowerCase() : '';

      Object.defineProperty(metrics, 'width', {
        value: wv || null,
        writable: true,
        enumerable: true,
        configurable: true
      });
      Object.defineProperty(metrics, 'height', {
        value: hv || null,
        writable: true,
        enumerable: true,
        configurable: true
      });
      Object.defineProperty(metrics, 'overflow', {
        value: ov || null,
        writable: true,
        enumerable: true,
        configurable: true
      });

      const isZeroW = wv === '0px' || wv === '0';
      const isZeroH = hv === '0px' || hv === '0';
      const hidesOverflow = (ov === 'hidden' || ov === 'clip') && !!overflowClipAxes(el, cs);
      if ((isZeroW || isZeroH) && hidesOverflow) hints.push('zeroSizeOverflowHidden');
    } catch {
      flags.push('size-parse-failed');
    }

    // offscreen heuristic (string-based; no geometry)
    try {
      const pos = cs.position != null ? String(cs.position).trim().toLowerCase() : '';
      const left = cs.left != null ? String(cs.left).trim().toLowerCase() : '';
      const top = cs.top != null ? String(cs.top).trim().toLowerCase() : '';
      const ti = cs.textIndent != null ? String(cs.textIndent).trim().toLowerCase() : '';

      metrics.position = pos || null;
      metrics.left = left || null;
      metrics.top = top || null;
      metrics.textIndent = ti || null;

      // em/rem convert to an approximate px value (root font-size 16px,
      // the common default) so a value like "-999em" is correctly judged
      // against the px threshold below instead of being compared as a
      // bare number -999, which never crosses it regardless of unit.
      const parsePx = (s) => {
        if (!s || s === 'auto') return null;
        const m = String(s).match(/-?\d+(\.\d+)?(em|rem|px)?/);
        if (!m) return null;
        const n = Number.parseFloat(m[0]);
        if (!Number.isFinite(n)) return null;
        const unit = m[2];
        return unit === 'em' || unit === 'rem' ? n * 16 : n;
      };

      const l = parsePx(left);
      const t = parsePx(top);
      const ind = parsePx(ti);

      if (pos === 'absolute' || pos === 'fixed') {
        if ((l != null && l <= -5000) || (t != null && t <= -5000)) hints.push('offscreen');
      }
      if (ind != null && ind <= -5000) hints.push('offscreen');
    } catch {
      flags.push('offscreen-parse-failed');
    }

    // Dedupe hints, stable order
    const order = ['opacityZero', 'offscreen', 'clipped', 'zeroSizeOverflowHidden'];
    const seen = new Set();
    const stable = [];
    for (const k of order) {
      if (hints.indexOf(k) !== -1 && !seen.has(k)) {
        seen.add(k);
        stable.push(k);
      }
    }

    const out = { hints: stable, metrics, flags };

    try {
      if (__visibilityHintsCache) {
        __visibilityHintsCache.set(el, {
          hints: stable.slice(0),
          metrics: { ...metrics },
          flags: flags.slice(0)
        });
      }
    } catch {
      __perfInc('visibilityHints.nocache');
    }

    return out;
  }

  // Back-compat: keep existing helper but implement via new name helper.
  function hasAccessibleName(el) {
    const info = getAccessibleNameInfo(el);
    return !!(info && info.present && trim(info.value));
  }

  function createSelectorUniqIndex() {
    const idCount = new Map();
    const testIdCount = new Map(); // data-testid + data-test + data-cy + data-qa
    const nameCount = new Map(); // key: tag|name
    const ariaLabelCount = new Map(); // key: tag|aria-label
    const roleAriaLabelCount = new Map(); // key: role|aria-label

    const sel = '[id],[data-testid],[data-test],[data-cy],[data-qa],[name],[aria-label],[role]';
    // Counted over the whole document, hidden, excluded and out-of-scope
    // elements included: a selector is resolved against the document
    // (querySelector), so an id is unique only if no other element there has
    // it. A hidden copy of a menu with the same ids made "#menu" resolve to
    // the hidden one. Open shadow roots count too, as before, which can only
    // make an anchor less often unique.
    const nodes = [];
    const scopes = document ? [document] : [];
    const seenScopes = new Set();
    while (scopes.length) {
      const scope = scopes.shift();
      if (!scope || seenScopes.has(scope) || !dom.get(scope, 'querySelectorAll')) continue;
      seenScopes.add(scope);
      try {
        for (const el of dom.querySelectorAll(scope, sel)) nodes.push(el);
      } catch {
        /* an unreadable scope adds nothing */
      }
      if (!includeShadowDom) continue;
      let all;
      try {
        all = dom.querySelectorAll(scope, '*');
      } catch {
        all = [];
      }
      for (const el of all) {
        const sr = el && dom.nodeType(el) === 1 ? dom.shadowRoot(el) : null;
        if (sr) scopes.push(sr);
      }
    }

    const inc = (map, key) => map.set(key, (map.get(key) || 0) + 1);

    for (const el of nodes) {
      if (!el || dom.nodeType(el) !== 1) continue;

      const tag = (dom.tagName(el) || '').toLowerCase();

      const elementId = dom.getAttribute(el, 'id');
      if (elementId && elementId.trim()) inc(idCount, elementId.trim());

      for (const a of ['data-testid', 'data-test', 'data-cy', 'data-qa']) {
        const v = dom.getAttribute(el, a);
        if (v && v.trim()) inc(testIdCount, a + '=' + v.trim());
      }

      const name = dom.getAttribute(el, 'name');
      if (name && name.trim() && tag) inc(nameCount, tag + '|' + name.trim());

      const aria = dom.getAttribute(el, 'aria-label');
      if (aria && aria.trim() && tag) inc(ariaLabelCount, tag + '|' + aria.trim());

      const role = dom.getAttribute(el, 'role');
      if (role && role.trim() && aria && aria.trim()) {
        inc(roleAriaLabelCount, role.trim() + '|' + aria.trim());
      }
    }

    return { idCount, testIdCount, nameCount, ariaLabelCount, roleAriaLabelCount };
  }

  function buildSimpleSelector(el, fallbackTag) {
    try {
      if (!el || dom.nodeType(el) !== 1) return fallbackTag || 'html';

      const tag = (dom.tagName(el) || fallbackTag || 'html').toLowerCase();

      const cssEscapeIdent = __cssEscapeIdent;

      const escapeAttrValue = __escapeAttrValue;

      // Same trimmed-check / raw-value-embed split as buildSelectorUncached's
      // anchor builders (see that function's header comment): a CSS
      // attribute/ID selector must match the DOM attribute's real,
      // untrimmed value exactly, so only the truthiness check may trim.
      const usable = __valueSelectable;
      const elementId = dom.get(el, 'getAttribute') && dom.getAttribute(el, 'id');
      if (elementId && elementId.trim() && usable(elementId))
        return '#' + cssEscapeIdent(elementId);

      for (const a of ['data-testid', 'data-test', 'data-cy', 'data-qa']) {
        const v = dom.get(el, 'getAttribute') && dom.getAttribute(el, a);
        if (v && v.trim() && usable(v)) return '[' + a + '="' + escapeAttrValue(v) + '"]';
      }

      const name = dom.get(el, 'getAttribute') && dom.getAttribute(el, 'name');
      if (name && name.trim() && usable(name))
        return tag + '[name="' + escapeAttrValue(name) + '"]';

      return tag;
    } catch {
      return fallbackTag || 'html';
    }
  }

  function getUniqIndex() {
    const scopeObj = __getScopeObj();
    if (!scopeObj || !__uniqIndexByScope) {
      __perfInc('uniqIndex.nocache');
      // Fallback: build per call (should be rare; determinism preserved)
      return createSelectorUniqIndex();
    }

    // Partitioned by __selectorOptsKey: the index's counts depend on
    // includeShadowDom/excludeSelectors (via queryAllSmart), so a scope
    // reused across runs with different options must not share indices.
    let perScope;
    try {
      perScope = __uniqIndexByScope.get(scopeObj);
      if (!(perScope instanceof Map)) {
        perScope = new Map();
        __uniqIndexByScope.set(scopeObj, perScope);
      }
    } catch {
      __perfInc('uniqIndex.nocache');
      return createSelectorUniqIndex();
    }

    const key = __getSelectorOptsKey();
    const cached = perScope.get(key);
    if (cached) {
      __perfInc('uniqIndex.hit');
      return cached;
    }

    __perfInc('uniqIndex.miss');
    const idx = createSelectorUniqIndex();
    try {
      perScope.set(key, idx);
    } catch {
      /* ignore */
    }
    __perfInc('uniqIndex.build');
    return idx;
  }

  // An element's type selector: an HTML element's name in lower case, and
  // an SVG or MathML element's as written (foreignObject), which is how a
  // selector engine that compares foreign names exactly, jsdom's among them,
  // matches it.
  function typeSelectorOf(node) {
    const local = String(dom.localName(node) || '');
    return dom.namespaceURI(node) === 'http://www.w3.org/1999/xhtml' ? local.toLowerCase() : local;
  }

  function buildSelectorUncached(el) {
    const escapeAttrValue = __escapeAttrValue;
    const usable = __valueSelectable;
    try {
      if (!el || dom.nodeType(el) !== 1) return 'html';

      const cssEscape = __cssEscapeIdent;

      const idx = getUniqIndex();
      const tag = typeSelectorOf(el);

      // NOTE: every anchor builder below keys its uniqueness-index lookup on
      // the *trimmed* attribute value (matching how the index itself was
      // built in createSelectorUniqIndex, so whitespace-only differences
      // don't spuriously count as "different" values) but embeds the *raw,
      // untrimmed* attribute value in the actual CSS selector string. A CSS
      // attribute selector (`[attr="..."]`) requires an exact match against
      // the real DOM attribute -- trimming the embedded value while the
      // real attribute keeps its whitespace produces a selector that can
      // never match -- e.g. on Slack's real homepage, several
      // `role="region"` promo cards have a templated `aria-label` ending
      // in a trailing ", " (a
      // string-concatenation artifact, not a typo), which made every one of
      // these anchor builders silently construct a non-matching selector,
      // falling through to the document-wide non-unique `buildSimpleSelector`
      // tag-only fallback (e.g. plain "header") for elements that actually
      // had a perfectly good, unique aria-label anchor available -- and any
      // downstream consumer re-resolving that bare-tag selector via
      // `querySelector` silently gets the *wrong* element instead of an
      // error.
      const uniqueIdSel = () => {
        const elementId = dom.getAttribute(el, 'id');
        if (!elementId || !elementId.trim() || !usable(elementId)) return null;
        if (idx && (idx.idCount.get(elementId.trim()) || 0) === 1)
          return '#' + cssEscape(elementId);
        return null;
      };

      const uniqueTestSel = () => {
        for (const a of ['data-testid', 'data-test', 'data-cy', 'data-qa']) {
          const v = dom.getAttribute(el, a);
          if (!v || !v.trim() || !usable(v)) continue;
          const key = a + '=' + v.trim();
          if (idx && (idx.testIdCount.get(key) || 0) === 1) {
            return '[' + a + '="' + escapeAttrValue(v) + '"]';
          }
        }
        return null;
      };

      const uniqueNameSel = () => {
        const v = dom.getAttribute(el, 'name');
        if (!v || !v.trim() || !tag || !usable(v)) return null;
        const key = tag + '|' + v.trim();
        if (idx && (idx.nameCount.get(key) || 0) === 1)
          return tag + '[name="' + escapeAttrValue(v) + '"]';
        return null;
      };

      const uniqueAriaSel = () => {
        const v = dom.getAttribute(el, 'aria-label');
        if (!v || !v.trim() || !tag || !usable(v)) return null;
        const key = tag + '|' + v.trim();
        if (idx && (idx.ariaLabelCount.get(key) || 0) === 1)
          return tag + '[aria-label="' + escapeAttrValue(v) + '"]';
        return null;
      };

      const uniqueRoleAriaSel = () => {
        const role = dom.getAttribute(el, 'role');
        const aria = dom.getAttribute(el, 'aria-label');
        if (!role || !role.trim() || !aria || !aria.trim() || !usable(role) || !usable(aria))
          return null;
        const key = role.trim() + '|' + aria.trim();
        if (idx && (idx.roleAriaLabelCount.get(key) || 0) === 1) {
          return (
            '[role="' + escapeAttrValue(role) + '"][aria-label="' + escapeAttrValue(aria) + '"]'
          );
        }
        return null;
      };

      const direct =
        uniqueIdSel() ||
        uniqueTestSel() ||
        uniqueRoleAriaSel() ||
        uniqueNameSel() ||
        uniqueAriaSel();

      // A direct anchor stands for the element only if the selector engine
      // reads it back as naming it.
      let directMatches = false;
      try {
        directMatches = !!direct && dom.matches(el, direct);
      } catch {}
      if (directMatches) return direct;

      const parts = [];
      // Each element on the path with the part of its step that names it
      // (its tag or its anchor), checked once the path is built; and
      // whether any step's :nth-of-type index needs the CSS engine to check
      // it (siblings of mixed namespaces, see __siblingInfo).
      const steps = [];
      let countsUnsure = false;

      // jsdom's selector engine matches no camelCase type selector of an
      // SVG element (foreignObject, linearGradient) followed by a
      // combinator, though browsers do: `svg > foreignObject > div` finds
      // nothing in jsdom. With a pseudo-class beside it, both match it, so
      // such a step above the element always has its :nth-of-type.
      const isCamelCase = (t) => t !== t.toLowerCase();
      function nthOfType(node) {
        const t = typeSelectorOf(node) || '*';
        steps.push([node, t]);
        // A child of a shadow root has siblings as one of an element does.
        const up = dom.parentNode(node);
        const p = dom.parentElement(node) || (up && dom.nodeType(up) === 11 ? up : null);
        if (!p) return t;
        // A tag shared with another sibling needs :nth-of-type to be
        // unambiguous; a tag of its own does not.
        const info = __siblingInfo(node);
        if (!info) return t;
        if (info.mixed) countsUnsure = true;
        return info.sameType > 1 || (node !== el && isCamelCase(t))
          ? t + ':nth-of-type(' + info.ofType + ')'
          : t;
      }
      // An anchor's type selector, with the :nth-of-type jsdom needs.
      const anchorType = (node, t) => {
        if (!isCamelCase(t)) return t;
        const info = __siblingInfo(node);
        if (info && info.mixed) countsUnsure = true;
        return info ? t + ':nth-of-type(' + info.ofType + ')' : t;
      };

      let node = el;
      let safety = 0;

      // Only apply the "stop climbing once we reach a contextSelector-
      // matched root" shortcut when there's a single (or no) matched
      // root -- resolveContextRoots() resolves to `[documentElement]`
      // when no contextSelector is given, so this is the overwhelmingly
      // common case and behaves exactly as before.
      //
      // With MULTIPLE matched roots (multi-region contextSelector
      // scans), stopping there without recording anything about which
      // root produced an ambiguous, non-unique selector string for two
      // structurally-identical regions is a real bug -- e.g. two
      // wrapper <div>s, each containing two identical ".widget"
      // sections scanned via `contextSelector: '.widget'`, produced the
      // *same* selector string ("section:nth-of-type(1) > div > div >
      // button") for the equivalent button in each wrapper --
      // resolving to 2 elements instead of 1 when queried, and pointing
      // at the wrong one for at least one of the two occurrences. The
      // existing `el.matches(candidate)` safety check below couldn't
      // catch this: it only verifies THIS element matches the string,
      // never that the string is unique document-wide.
      //
      // So when multiple roots are in play, don't stop early --
      // keep climbing (same as the always-correct no-contextSelector
      // path) until finding an anchor that's actually unique or reaching the
      // true document root, which is always singular. That preserves
      // the invariant the final safety-check comment below relies on,
      // rather than needing a separate (more expensive) document-wide
      // uniqueness re-check.
      const stopAtMatchedRoot = roots.length <= 1;

      // The path climbs 20 steps at most. A deeper element with no unique
      // anchor on the way can then share its last 20 steps with another
      // element; only then does the path go on up, until an anchor or the
      // root pins it, so the selectors of every other element stay short.
      let limit = 20;
      let pinned = false;
      for (;;) {
        while (node && dom.nodeType(node) === 1 && safety++ < limit) {
          let anchor = null;

          if (node !== el) {
            const t = typeSelectorOf(node);
            // Same trimmed-key-lookup / raw-value-embed split as the direct
            // anchor builders above -- see this function's header comment.
            const id = dom.getAttribute(node, 'id');
            if (id && id.trim() && usable(id) && idx && (idx.idCount.get(id.trim()) || 0) === 1)
              anchor = '#' + cssEscape(id);
            if (!anchor) {
              for (const a of ['data-testid', 'data-test', 'data-cy', 'data-qa']) {
                const v = dom.getAttribute(node, a);
                if (
                  v &&
                  v.trim() &&
                  usable(v) &&
                  idx &&
                  (idx.testIdCount.get(a + '=' + v.trim()) || 0) === 1
                ) {
                  anchor = '[' + a + '="' + escapeAttrValue(v) + '"]';
                  break;
                }
              }
            }
            if (!anchor) {
              const name = dom.getAttribute(node, 'name');
              if (
                name &&
                name.trim() &&
                usable(name) &&
                t &&
                idx &&
                (idx.nameCount.get(t + '|' + name.trim()) || 0) === 1
              ) {
                anchor = anchorType(node, t) + '[name="' + escapeAttrValue(name) + '"]';
              }
            }
            if (!anchor) {
              const aria = dom.getAttribute(node, 'aria-label');
              if (
                aria &&
                aria.trim() &&
                usable(aria) &&
                t &&
                idx &&
                (idx.ariaLabelCount.get(t + '|' + aria.trim()) || 0) === 1
              ) {
                anchor = anchorType(node, t) + '[aria-label="' + escapeAttrValue(aria) + '"]';
              }
            }
          }

          if (node === el) {
            parts.unshift(nthOfType(node));
          } else if (anchor) {
            parts.unshift(anchor);
            steps.push([node, anchor]);
            pinned = true;
            break;
          } else {
            parts.unshift(nthOfType(node));
          }

          if (!dom.parentElement(node) || (stopAtMatchedRoot && roots.includes(node))) {
            // An element at the top of a shadow root has no parent element,
            // as <html> has none, but its tag alone also matches the same
            // tag deeper in the root: `:not(* > *)` keeps the step to the
            // root's own children, so shadowRoot.querySelector finds it.
            const up = dom.parentNode(node);
            if (!dom.parentElement(node) && up && dom.nodeType(up) === 11) {
              parts[0] += ':not(* > *)';
              steps[steps.length - 1] = [node, steps[steps.length - 1][1] + ':not(* > *)'];
            }
            pinned = true;
            break;
          }
          node = dom.parentElement(node);
        }
        if (pinned || limit > 20 || !node || dom.nodeType(node) !== 1) break;
        let shared = false;
        try {
          const root = dom.getRootNode(el);
          const found = root ? dom.querySelectorAll(root, parts.join(' > ')) : null;
          shared = !!found && found.length !== 1;
        } catch {
          shared = false;
        }
        if (!shared) break;
        limit = 10000;
      }

      const candidate = parts.join(' > ') || tag || 'html';

      // Verify the constructed selector string resolves to `el` by the CSS
      // engine's own semantics: a tag lowercased from an SVG element's
      // camelCase name (foreignObject) does not match it, and an anchor
      // may not parse. The chain matches `el` when each step's tag or
      // anchor matches its element and each :nth-of-type index is right.
      // The indexes come from __siblingInfo, which counts siblings as CSS
      // does unless they mix namespaces, so then the whole chain is
      // matched; otherwise only the tags and anchors, each at constant
      // cost. Matching the whole chain every time made the engine count
      // each step's siblings again: 1.9 s for 16,000 flat <img> findings
      // in Chromium.
      //
      // This intentionally does NOT re-verify global uniqueness via a
      // whole-document query: every path segment above pins an exact
      // position relative to its own parent via `>` (child, not
      // descendant) combinators, so a correctly-matching chain can
      // only resolve to one element short of a malformed document
      // (e.g. two <html> roots) -- true as long as the walk above
      // never stops short of an anchor/root that's actually unique, which is
      // exactly what `stopAtMatchedRoot` guarantees (see its own
      // comment above; without it, a multi-root contextSelector scan
      // stopping early would violate this invariant silently).
      try {
        if (
          el &&
          typeof dom.get(el, 'matches') === 'function' &&
          (countsUnsure
            ? dom.matches(el, candidate)
            : steps.every(([node, sel]) => dom.matches(node, sel)))
        )
          return candidate;
      } catch {}

      // The path wasn't confirmed. A short selector stands in when it names
      // `el` alone. Otherwise the path is kept where the selector engine
      // can't read it (jsdom misreads some escaped ids, and a browser reads
      // them right), but not where it is wrong, as siblings of two namespaces
      // sharing a tag make it: then the short one, which at least matches
      // `el`. An id another element shares, standing in
      // for a path jsdom couldn't read, named that other element.
      const simple = buildSimpleSelector(el, tag || 'html');
      const resolve = (sel) => {
        try {
          const root = dom.getRootNode(el);
          return root ? [...dom.querySelectorAll(root, sel)] : [];
        } catch {
          return [];
        }
      };
      const bySimple = resolve(simple);
      if (bySimple.length === 1 && bySimple[0] === el) return simple;
      const byPath = resolve(candidate);
      if (byPath.includes(el)) return candidate;
      // Names other elements, or nothing where its :nth-of-type counts are in
      // doubt (siblings of two namespaces): wrong, not unread.
      return byPath.length || countsUnsure ? simple : candidate;
    } catch {
      return 'html';
    }
  }

  function buildSelector(el) {
    const cache = __getSelectorCacheForOpts();
    try {
      if (cache && el && typeof el === 'object' && cache.has(el)) {
        __perfInc('selector.hit');
        return cache.get(el) || 'html';
      }
    } catch {}
    __perfInc('selector.miss');
    const sel = buildSelectorUncached(el);
    try {
      if (cache && el && typeof el === 'object') cache.set(el, sel);
    } catch {}
    return sel;
  }

  // Sibling-index path from documentElement's descendants down to `el`
  // ([] if `el` IS the documentElement); null if `el` is falsy or detached
  // in a way that makes indexing impossible. A more robust element-identity
  // mechanism than a CSS selector string alone (survives some DOM changes
  // a selector wouldn't -- e.g. an id/class rename), at the cost of not
  // being usable as a real CSS selector itself.
  function structuralPath(el) {
    if (!el || typeof el !== 'object') return null;
    const path = [];
    let node = el;
    let guard = 0;
    try {
      // The only unbounded walk here. A consistent tree ends it at the
      // root; this bound covers a parent chain that cycles, and sits far
      // above any depth a real document reaches.
      while (node && dom.parentElement(node)) {
        if (guard++ >= 10000) return null;
        const parent = dom.parentElement(node);
        // Counted by sibling links, not parent.children: in jsdom that
        // collection stays live once read, and every later change under a
        // large parent (body, say) rebuilds it, which made closing a
        // scanned 20,000-node document take seconds.
        const info = __siblingInfo(node);
        let idx = info ? info.index : -1;
        if (idx < 0) {
          idx = 0;
          for (
            let sib = dom.previousElementSibling(node);
            sib;
            sib = dom.previousElementSibling(sib)
          )
            idx++;
        }
        path.unshift(idx);
        node = parent;
      }
      // The path is from documentElement down. An element in a shadow tree
      // is not under it: its path would count from the shadow root's first
      // element and name an element in the document instead.
      if (node && dom.parentNode(node) && dom.nodeType(dom.parentNode(node)) === 11) return null;
    } catch {
      return null;
    }
    return path;
  }

  // For an element in a shadow tree, the selectors of the shadow hosts that
  // lead to it, outermost first, each resolved in the tree that holds it;
  // the element's own selector is resolved in its shadow root. null for an
  // element in the document, or when a host gets no selector.
  // How many shadow roots deep an element's path from the document may go.
  const MAX_SHADOW_HOSTS = 1000;

  function buildShadowHostSelectors(el) {
    try {
      if (!el || dom.nodeType(el) !== 1 || typeof dom.get(el, 'getRootNode') !== 'function')
        return null;
      const hosts = [];
      let root = dom.getRootNode(el);
      // The walk goes out from the element, so stopping short kept the
      // innermost hosts and lost the outermost: a path that no longer starts
      // at the document, the same for every element past the limit. Past
      // MAX_SHADOW_HOSTS there is no path rather than a wrong one.
      while (root && dom.nodeType(root) === 11 && dom.host(root)) {
        if (hosts.length >= MAX_SHADOW_HOSTS) return null;
        hosts.unshift(dom.host(root));
        root = dom.getRootNode(dom.host(root));
      }
      if (!hosts.length) return null;
      const out = [];
      for (const host of hosts) {
        const sel = String(buildSelector(host) || '');
        if (!sel) return null;
        out.push(sel);
      }
      return out;
    } catch {
      return null;
    }
  }

  // Occurrence-level structural path: prefers the actual element reference
  // (exact, no re-resolution risk) and only falls back to re-resolving via
  // the occurrence's own selector when no element reference was kept, with
  // the accepted caveat that a non-unique selector could resolve to a
  // different element than originally intended.
  function buildStructuralPath(node, selector) {
    if (node && typeof node === 'object') {
      const p = structuralPath(node);
      if (p) return p;
      // In a shadow tree the selector holds only inside its shadow root;
      // read against the document it would find another element.
      if (buildShadowHostSelectors(node)) return null;
    }
    if (
      selector &&
      typeof selector === 'string' &&
      document &&
      typeof dom.get(document, 'querySelector') === 'function'
    ) {
      // A rule that reports its element never lands here. Counted so the
      // cost of re-finding one shows up in perfStats, not just as a slow scan.
      __perfInc('structuralPath.selectorFallback');

      let el;
      try {
        el = dom.querySelector(document, selector);
      } catch {
        el = null;
      }
      if (el) return structuralPath(el);
    }
    return null;
  }

  function getNonEmptyTitle(el) {
    if (!getAttributeInfo) return null;
    try {
      const info = getAttributeInfo(el, 'title');
      const v = info && info.present ? trim(info.value) : '';
      return v ? v : null;
    } catch {
      return null;
    }
  }

  function isPlaceholderCapable(el) {
    // Per HTML, `placeholder` is only a name/hint source for text-entry
    // input types and <textarea>. Browsers/AT ignore it on other input
    // types (checkbox, radio, range, color, date, file, ...) and on
    // <select>, so it must not be treated as an accessible-name source
    // for those.
    try {
      if (!isElement(el)) return false;
      const tag = (dom.tagName(el) || '').toLowerCase();
      if (tag === 'textarea') return true;
      if (tag !== 'input') return false;
      const type = (
        (dom.get(el, 'getAttribute') && (dom.getAttribute(el, 'type') || 'text')) ||
        'text'
      )
        .toLowerCase()
        .trim();
      const t = type || 'text';
      return (
        t === 'text' ||
        t === 'search' ||
        t === 'tel' ||
        t === 'url' ||
        t === 'email' ||
        t === 'password' ||
        t === 'number'
      );
    } catch {
      return false;
    }
  }

  function getNonEmptyPlaceholder(el) {
    if (!getAttributeInfo) return null;
    if (!isPlaceholderCapable(el)) return null;
    try {
      const info = getAttributeInfo(el, 'placeholder');
      const v = info && info.present ? trim(info.value) : '';
      return v ? v : null;
    } catch {
      return null;
    }
  }

  // A <label> contributes a name to its associated control either via its
  // own aria-label/aria-labelledby (checked first, the usual ARIA-over-
  // content precedence, so <label aria-label="Toggle Navigation"> names
  // its control even when its only child content is aria-hidden), or,
  // failing that, its rendered content (getContentNameInfo, which excludes
  // aria-hidden/display:none/inert descendants, so a label whose only
  // text is aria-hidden gives the control no name despite the association).
  // A <label> hidden by hidden, display: none, visibility: hidden or
  // aria-hidden names nothing: accname skips a hidden node unless
  // aria-labelledby points at it, and Chrome and Firefox both give
  // <label for hidden> + <input> an empty name. Only hiding that leaves the
  // control shown counts. When one aria-hidden or visibility: hidden
  // ancestor hides both, accname still names the hidden control from its
  // hidden label, and the label is no less on screen than the control. A
  // visually hidden (clipped) label is rendered, so it counts too.
  function isLabelHiddenApartFromControl(lab, control) {
    const controlChain = new Set();
    // Bounded as a safety net only: a walk up a real tree always ends.
    for (let n = control, i = 0; n && i < 100000; n = dom.parentElement(n), i++)
      controlChain.add(n);
    for (
      let n = lab, i = 0;
      n && i < 100000 && !controlChain.has(n);
      n = dom.parentElement(n), i++
    ) {
      if (hasEffectiveHiddenAttr(n)) return true;
      if (lower(getAttr(n, 'aria-hidden')) === 'true') return true;
      if (computedStyle(n).display === 'none') return true;
    }
    const isInvisible = (el) => {
      const v = computedStyle(el).visibility;
      return v === 'hidden' || v === 'collapse';
    };
    return isInvisible(lab) && !(control && isInvisible(control));
  }

  function labelContributesAccessibleName(lab, control) {
    try {
      if (isLabelHiddenApartFromControl(lab, control)) return false;
    } catch {}
    try {
      const aria = getAriaNameInfo(lab, null, {});
      if (aria && aria.present && trim(aria.value)) return true;
    } catch {}
    try {
      const info = getContentNameInfo(lab, null, { skipNode: control });
      if (info && info.present && trim(info.value)) return true;
    } catch {
      return true; // conservative on error: don't newly fail
    }
    // A <label> with no aria-name and empty own content can still
    // contribute a name via its own title attribute -- accname's title-
    // fallback step applies to any element, the label itself included, so
    // `<label for="..." title="Search"></label>` with empty content is an
    // intentional PASS. Without this, form-control-programmatic-label-present
    // would wrongly fail it.
    try {
      return !!getNonEmptyTitle(lab);
    } catch {
      return false;
    }
  }

  function hasLabelAssociation(el) {
    // Deterministic, stable subset:
    // - <label for="id">
    // - wrapping <label> ... <input> ...
    // A structural association alone isn't enough; see
    // labelContributesAccessibleName above for what counts.
    if (!isElement(el)) return false;

    try {
      if (
        __labelAssociationCache &&
        el &&
        typeof el === 'object' &&
        __labelAssociationCache.has(el)
      ) {
        __perfInc('labelAssociation.hit');
        return !!__labelAssociationCache.get(el);
      }
    } catch {}

    __perfInc('labelAssociation.miss');
    // getAssociatedLabelElements resolves both wrapping <label> and
    // <label for="id"> association as real elements, without the native
    // `.labels`/`.control` pair -- see that function's header comment for
    // why (jsdom implements `.labels` as an expensive whole-document walk;
    // this doesn't).
    const associatedLabels = getAssociatedLabelElements(el);
    const out = associatedLabels.length
      ? associatedLabels.some((lab) => labelContributesAccessibleName(lab, el))
      : false;

    try {
      if (__labelAssociationCache && el && typeof el === 'object')
        __labelAssociationCache.set(el, !!out);
    } catch {}

    return out;
  }

  // Input types whose placeholder HTML-AAM uses as the last name source.
  const PLACEHOLDER_NAMED_INPUT_TYPES = new Set([
    'text',
    'password',
    'number',
    'search',
    'tel',
    'email',
    'url'
  ]);

  // The name an element gets from its own HTML host markup rather than from
  // ARIA: an associated <label> on a labelable element, the first child
  // <legend> of a <fieldset>, the first child <caption> of a <table>, and,
  // only when opts.placeholder is true, the placeholder of a text-like
  // <input> or a <textarea> (HTML-AAM's last source). For the
  // name-from-author-only role rules (role="textbox", "slider",
  // "radiogroup", ...), whose ARIA check does not look at host markup: the
  // browser still computes these for the native host whatever role it
  // carries. Returns { present, value, mechanism } with mechanism one of
  // 'label', 'legend', 'caption', 'placeholder' or 'none'.
  function getNativeHostNameInfo(el, _ctx, opts) {
    const none = { present: false, value: '', mechanism: 'none' };
    if (!isElement(el)) return none;
    if (dom.namespaceURI(el) && dom.namespaceURI(el) !== 'http://www.w3.org/1999/xhtml')
      return none;
    const tag = lower(dom.localName(el) || dom.tagName(el));

    try {
      const labelOpts = Object.assign({}, opts, { __idrefVisited: new Set([el]) });
      const labels = getAssociatedLabelsNameInfo(el, _ctx, labelOpts);
      if (labels.present && labels.value) {
        return { present: true, value: labels.value, mechanism: 'label' };
      }
    } catch {}

    const firstChildOfType = (childTag) => {
      const kids = dom.children(el) ? [...dom.children(el)] : [];
      for (const kid of kids) {
        if (lower(dom.localName(kid)) === childTag) return kid;
      }
      return null;
    };
    const contentOf = (child, mechanism) => {
      if (!child) return null;
      const info = getContentNameInfo(child, _ctx, opts);
      const value = info && info.present ? trim(info.value) : '';
      return value ? { present: true, value, mechanism } : null;
    };

    if (tag === 'fieldset') {
      const r = contentOf(firstChildOfType('legend'), 'legend');
      if (r) return r;
    }
    if (tag === 'table') {
      const r = contentOf(firstChildOfType('caption'), 'caption');
      if (r) return r;
    }

    if (opts && opts.placeholder) {
      const type = tag === 'input' ? lower(getAttr(el, 'type') || 'text') : '';
      if (tag === 'textarea' || (tag === 'input' && PLACEHOLDER_NAMED_INPUT_TYPES.has(type))) {
        const ph = trim(String(getAttr(el, 'placeholder') || '').replace(/\s+/g, ' '));
        if (ph) return { present: true, value: ph, mechanism: 'placeholder' };
      }
    }
    return none;
  }

  function getLabelMethod(el, _ctx, _opts) {
    // returns { method, value } where value is best-effort text, deterministically trimmed
    if (!isElement(el)) return { method: 'none', value: null };

    try {
      if (__labelMethodCache && el && typeof el === 'object' && __labelMethodCache.has(el)) {
        __perfInc('labelMethod.hit');
        const c = __labelMethodCache.get(el);
        if (c && typeof c === 'object') {
          return { method: c.method || 'none', value: c.value == null ? null : String(c.value) };
        }
      }
    } catch {}

    __perfInc('labelMethod.miss');
    let out = { method: 'none', value: null };

    if (hasLabelAssociation(el)) out = { method: 'label', value: null };
    else if (getAriaLabelledByInfo) {
      try {
        const info = getAriaLabelledByInfo(el, _ctx, { maxRefs: 8 });
        const v = info && info.present ? trim(info.value) : '';
        if (v) out = { method: 'aria-labelledby', value: v };
      } catch {}
    }

    if (out.method === 'none' && getAriaLabelInfo) {
      try {
        const info = getAriaLabelInfo(el);
        const v = info && info.present ? trim(info.value) : '';
        if (v) out = { method: 'aria-label', value: v };
      } catch {}
    }

    if (out.method === 'none') {
      const titleV = getNonEmptyTitle(el);
      if (titleV) out = { method: 'title', value: titleV };
    }

    if (out.method === 'none') {
      const phV = getNonEmptyPlaceholder(el);
      if (phV) out = { method: 'placeholder', value: phV };
    }

    try {
      if (__labelMethodCache && el && typeof el === 'object') {
        __labelMethodCache.set(el, { method: out.method, value: out.value });
      }
    } catch {}

    return out;
  }

  function getLabelStrength(method) {
    // policy choice; this is deterministic and tweakable
    if (method === 'label' || method === 'aria-labelledby') return 'strong';
    if (method === 'aria-label') return 'medium';
    if (method === 'title' || method === 'placeholder') return 'weak';
    return 'none';
  }

  function reportOccurrence(node, partial) {
    const o =
      partial && typeof partial === 'object' && !Array.isArray(partial) ? { ...partial } : {};
    // Attach the node for engine-side finalization. This must be removed later before returning results.
    // Defined, not assigned: a read-only __node a page's script put on
    // Object.prototype refuses no occurrence (round 12, R12F-6).
    Object.defineProperty(o, '__node', {
      value: node || null,
      writable: true,
      enumerable: true,
      configurable: true
    });
    return o;
  }

  // Resolves the final {outcome, severity, occurrences} for a rule that
  // collects two independent confidence tiers during one run: some
  // findings are confident enough for a hard `fail`, others only warrant
  // `cantTell` (e.g. "this needs human review"). The naive approach
  // (`if (failOccurrences.length) return fail(failOccurrences); else if
  // (cantTellOccurrences.length) return cantTell(cantTellOccurrences);`)
  // silently drops every cantTell-tier finding whenever at least one
  // fail-tier finding also exists on the same page. That's a real information
  // loss for a real scan, not just a test artifact: a page with one
  // confident violation and five "needs review" ones would report only
  // the one. This is a recurring shape across automatic rules with a
  // fail/cantTell split (e.g. aria-prohibited-attr's roleless-naming
  // branch, aria-hidden-focus's runtime-redirect downgrade), which is why
  // it's factored into this one shared helper rather than reimplemented
  // per rule.
  // The correct behavior when a fail-tier finding exists: the overall
  // outcome is still `fail` (a real, confident violation must still gate
  // CI), but BOTH buckets' occurrences are returned together, not just
  // the fail ones. Each occurrence already carries its own
  // distinguishing `data.details.reasonCode`/summary/hint, so nothing
  // about which findings were confident vs. which need review is lost;
  // only the single aggregate outcome label stays singular, which is
  // already this engine's accepted one-outcome-per-rule-run schema
  // constraint (changing that is a separate, much larger, cross-cutting
  // decision spanning report.js/baseline.js/explain.js/WCAG rollups,
  // out of scope for this helper).
  function resolveTieredOutcome(failOccurrences, cantTellOccurrences, severity) {
    function withOccurrenceTier(items, tier) {
      return items.map((occ) => {
        if (!occ || typeof occ !== 'object' || Array.isArray(occ)) return occ;
        if (occ.occurrenceOutcome === 'fail' || occ.occurrenceOutcome === 'cantTell') return occ;
        return { ...occ, occurrenceOutcome: tier };
      });
    }

    const fails = Array.isArray(failOccurrences) ? failOccurrences : [];
    const cantTells = Array.isArray(cantTellOccurrences) ? cantTellOccurrences : [];
    const failTier = withOccurrenceTier(fails, 'fail');
    const cantTellTier = withOccurrenceTier(cantTells, 'cantTell');
    if (fails.length) {
      return { outcome: 'fail', severity, occurrences: failTier.concat(cantTellTier) };
    }
    if (cantTells.length) {
      return { outcome: 'cantTell', severity, occurrences: cantTellTier };
    }
    return { outcome: 'pass', severity: 'minor', occurrences: [] };
  }

  let __contrastSharedCache = Object.create(null);
  try {
    // In Node/JSDOM checks, the harness sets global.window/global.document.
    // The engine may instantiate helpers per rule without passing opts.window,
    // so we must be able to recover the stable realm window to share caches.
    const w =
      realmWindow ||
      (document && dom.defaultView(document)) ||
      (typeof global !== 'undefined' && global.window ? global.window : null);

    if (w) {
      // Own keys only, and defined, as for the DOM helpers' cache above.
      const ownKey = (o, k) => Object.prototype.hasOwnProperty.call(o, k) && o[k];
      // A key the window has already (a setter a test puts there) is set as
      // it is; only a new one is defined.
      const defineOwn = (o, k) => {
        if (Object.prototype.hasOwnProperty.call(o, k)) o[k] = Object.create(null);
        else {
          Object.defineProperty(o, k, {
            value: Object.create(null),
            writable: true,
            enumerable: true,
            configurable: true
          });
        }
      };
      if (!ownKey(w, '__a11ycoreSharedCache')) defineOwn(w, '__a11ycoreSharedCache');
      const shared = w.__a11ycoreSharedCache;
      if (!ownKey(shared, 'contrast')) shared.contrast = Object.create(null);
      __contrastSharedCache = shared.contrast;
    }
  } catch {
    __contrastSharedCache = Object.create(null);
  }

  const __contrastShared = {
    trim,
    computedStyle,
    composedParent,
    buildSimpleSelector,
    escapeAttrValue: __escapeAttrValue,
    ancestorsIncludingSelf,
    closestCached,
    getLabelControl,
    getInternalsStateInfo,
    cssRulesOf,
    selectorIndex,
    isVisuallyHidden,
    getRoleInfo: (el) => getRoleInfo(el),
    getFocusableInfo: (el) => getFocusableInfo(el),
    selectSizeOf,
    containingBlockOf,
    holdsFixedBoxes,
    overflowClipAxes,
    overflowClipOutset,
    overflowClipRect,
    overflowClipWindow,
    paintsInTopLayer,
    ligatureIconText,
    __contrastSharedCache
  };

  // With no prototype: a key it is not given (contrast) is never read from
  // Object.prototype (round 12, R12F-1 to R12F-6).
  const contrast = createContrastHelpers(
    Object.assign(Object.create(null), {
      window: realmWindow || window,
      document,
      root: roots,
      includeShadowDom,
      excludeSelectors
    }),
    __contrastShared
  );

  // Expose shared cache to checks (deterministic, in-memory only)
  Object.defineProperty(contrast, 'sharedCache', {
    value: __contrastShared.__contrastSharedCache,
    writable: true,
    enumerable: true,
    configurable: true
  });

  const aria = createAriaHelpers(
    { window: realmWindow || window, document, root: roots },
    { trim, getLabelControl, getCustomElementInternals, flatParentElement, selectSizeOf }
  );

  // For rules whose check is inherently about the WHOLE page (does the
  // page have a title? a declared language? a way to skip repeated
  // blocks?) rather than about elements found within a scanned subtree --
  // these can't be answered correctly by scoping via queryAllSmart/ctx.root
  // the way per-element checks can, since a subtree that never had (and
  // was never meant to have) e.g. its own <title> shouldn't be faulted for
  // lacking one. `false` when `fragment:true` was explicitly set, or when
  // `contextSelector` scoped this run narrower than the whole document
  // (roots doesn't include document.documentElement); `true` in the
  // default/unscoped case, so this is a no-op for the overwhelming
  // majority of existing (whole-page) scans.
  // Whether a modal dialog is open, so that the rest of the document is
  // inert and assistive technology gets only the dialog. A rule about the
  // page's own structure (a level-one heading, a main landmark, a way to
  // bypass blocks, content in landmarks) cannot judge the page then: the
  // scan saw a dialog, not the page. See getOpenModalDialogs.
  //
  // A script-made modal counts here too: an element whose role is dialog or
  // alertdialog, with aria-modal="true", that is shown (drawn, and not under
  // aria-hidden="true" or inert). Only here: aria-modal makes nothing inert,
  // Tab and clicks still reach the page behind it, so getOpenModalDialogs and
  // the `modalInert` hiding leave that page to every other rule. The role is
  // the role attribute's: a <dialog> with aria-modal="true" opened without
  // showModal() is not modal (see getOpenModalDialogs). Searched in the
  // whole document and its open shadow roots, not the scan's scope, as
  // getOpenModalDialogs is.
  function isShownAriaModalDialog(el) {
    const role = aria.getExplicitRole(el);
    if (role !== 'dialog' && role !== 'alertdialog') return false;
    if (lower(getAttr(el, 'aria-modal')) !== 'true') return false;
    const vis = isDomVisibleEligible(el, null, {
      visibilityMode: 'styleOnly',
      disableGeometry: true,
      ignoreOpacity: true
    });
    const reasons = Array.isArray(vis && vis.reasons) ? vis.reasons : [];
    if (reasons.some((r) => HARD_HIDDEN_REASONS.has(r))) return false;
    for (const n of ancestorsIncludingSelf(el)) {
      if (!isElement(n)) continue;
      if (lower(getAttr(n, 'aria-hidden')) === 'true') return false;
      if (dom.hasAttribute(n, 'inert')) return false;
    }
    return true;
  }
  function isModalDialogOpen() {
    try {
      if (getOpenModalDialogs().length > 0) return true;
    } catch {
      return false;
    }
    for (const root of documentRoots()) {
      try {
        for (const el of dom.querySelectorAll(
          root,
          '[role~="dialog" i][aria-modal], [role~="alertdialog" i][aria-modal]'
        )) {
          if (isShownAriaModalDialog(el)) return true;
        }
      } catch {}
    }
    return false;
  }

  function isWholeDocumentScope() {
    if (fragment) return false;
    return roots.includes(dom.documentElement(document));
  }

  // Whether the document is a page of its own, not one shown in a frame
  // (an <iframe> or <frame> of another page): a page's title and language
  // are the top document's, and a frame is named by its <iframe>. Comparing
  // windows works across origins; a window that can't be read is a frame.
  // engineOptions.topLevelDocument says it instead, for a page a test runner
  // shows in a frame of its own.
  function isTopLevelDocument() {
    if (topLevelDocumentOption !== null) return topLevelDocumentOption;
    const win = realmWindow;
    if (!win) return true;
    try {
      return win.self === win.top;
    } catch {
      return false;
    }
  }

  // Whether a link's text reads as a skip link ("Skip to content", "Aller au
  // contenu", "Zum Inhalt"...), in the languages the engine ships and the
  // phrasings French sites use ("liens d'évitement"). One list for
  // every rule that looks for a skip link, so they recognise the same ones.
  const SKIP_LINK_WORDING = [
    /skip/i,
    /jump\s*to/i,
    /\b(aller|passer|acc[eé]der)\s+(directement\s+)?(au|aux|à\s+la|a\s+la|à\s+l['’]|a\s+l['’])\s*(contenu|navigation|menu|recherche|pied)/i,
    /acc[eè]s\s+(direct|rapide)/i,
    /[eé]vitement/i,
    /springen/i,
    /direkt\s+zu[mr]?\s/i,
    /zum\s+(haupt)?inhalt/i,
    /\bsaltar\b/i,
    /\bir\s+(directamente\s+)?(al|a\s+la)\s+(contenido|navegaci[oó]n|men[uú]|b[uú]squeda)/i,
    /スキップ|本文へ|本文に移動|コンテンツへ移動|メインコンテンツへ/
  ];
  function hasSkipLinkWording(text) {
    const s = typeof text === 'string' ? text : '';
    return SKIP_LINK_WORDING.some((re) => re.test(s));
  }

  // The fragment a link goes to in its own document, decoded and trimmed
  // ('' for "#"), or null for a link that leads to another document, or
  // has no fragment. The href is resolved against the document's base URL,
  // as the browser follows it: under <base href="/">, "#main" on
  // /products/42 leads to /#main, another page. A link stays on the page
  // when its URL without the fragment is the document's own URL without
  // its fragment, so a full URL of the page with a fragment counts too.
  // Where a URL can't be read, an href that starts with "#" counts, as it
  // did before.
  const withoutFragment = (url) => {
    const at = url.indexOf('#');
    return at < 0 ? url : url.slice(0, at);
  };
  function getSamePageFragment(a) {
    const href = trim(getAttr(a, 'href'));
    if (href.indexOf('#') < 0) return null;
    let fragment;
    try {
      const doc = dom.ownerDocument(a) || document;
      const docUrl = String(dom.get(doc, 'URL') || '');
      const resolved = new URL(href, dom.baseURI(doc) || docUrl).href;
      if (withoutFragment(resolved) !== withoutFragment(docUrl)) return null;
      fragment = resolved.slice(resolved.indexOf('#') + 1);
    } catch {
      if (href.charAt(0) !== '#') return null;
      fragment = href.slice(1);
    }
    try {
      fragment = decodeURIComponent(fragment);
    } catch {
      // keep the raw fragment if it isn't valid percent-encoding
    }
    return fragment.trim();
  }

  // What a link is made of, for a standard that judges text links, image
  // links and SVG links apart:
  // - 'svg': an <a> in SVG (an SVG link), whatever it holds;
  // - 'image': an <area> (a region of an image), or a link whose content is
  //   one or more images and no text;
  // - 'composite': a link whose content has both text and an image;
  // - 'text': any other link: its content is text, or it has neither (its
  //   name comes from its attributes).
  // An image is an <img>, an <svg>, an <object>, a <canvas>, or an element
  // whose role attribute is img (what is inside one is the image's). Text
  // is a text node with more than white space. Content is read in the flat
  // tree, leaving out what the default hidden-content policy hides
  // (display:none, [hidden], ...); content hidden only from assistive
  // technology (aria-hidden) is still drawn, and counts. Generated content
  // (::before, ::after) is not read.
  const LINK_KIND_IMAGES = new Set(['img', 'svg', 'object', 'canvas']);
  function getLinkKind(el) {
    if (!isElement(el)) return 'text';
    const tag = String(dom.localName(el) || '').toLowerCase();
    if (tag === 'a' && dom.namespaceURI(el) === 'http://www.w3.org/2000/svg') return 'svg';
    if (tag === 'area') return 'image';
    let text = false;
    let image = false;
    const visit = (node, depth) => {
      if (depth > 64 || (text && image)) return;
      for (const c of flatChildNodes(node)) {
        if (dom.nodeType(c) === 3) {
          if (/\S/.test(dom.nodeValue(c) || '')) text = true;
          continue;
        }
        if (isHiddenContent(c)) continue;
        const name = String(dom.localName(c) || '').toLowerCase();
        if (LINK_KIND_IMAGES.has(name) || aria.getExplicitRole(c) === 'img') image = true;
        else visit(c, depth + 1);
      }
    };
    try {
      visit(el, 0);
    } catch {}
    if (image) return text ? 'composite' : 'image';
    return 'text';
  }

  return {
    // DOM reads a page's named form controls and images can't redirect
    // (src/core/safe-dom.js): rules read the DOM through these.
    dom,

    // An element's computed style, read once per scan and shared by the
    // rules (an empty object where it can't be read). Seven rules asked for
    // it by this name and, not finding it, read the page's own.
    computedStyle,

    isValidLanguageTag,
    isRegisteredLanguageSubtag,
    isIso639LanguageCode,
    getImagesUsingMap,
    parseHtmlInteger,
    parseHtmlNonNegativeInteger,
    selectSizeOf,
    tableCellSpanOf,

    // Existing query/snippet utilities
    queryAll,
    queryAllDeep,
    queryAllSmart,
    getInternalsRoleElements,
    queryAllSource,
    isHiddenContent,
    getDoctypeInfo,
    getOuterHtmlSnippet,
    buildShadowHostSelectors,
    buildSimpleSelector,
    buildSelector,
    cssEscape: __cssEscapeIdent,
    buildStructuralPath,

    // Existing (back-compat)
    hasAccessibleName,
    isExcluded,
    isOccurrenceExcluded,
    isAccTreeEligible,
    isIncludedInAccessibilityTree,
    isDomVisibleEligible,
    isWholeDocumentScope,
    isTopLevelDocument,
    isModalDialogOpen,
    getOpenModalDialogs,
    isModalInert,
    getDocumentRoots: documentRoots,
    hasSkipLinkWording,
    getSamePageFragment,
    getLinkKind,

    // Engine-internal: sets which rule's rule-scoped excludeSelectors
    // (engineOptions.rules[ruleId].excludeSelectors) are currently in
    // effect. Called by dom-runner.js before each rule invocation, not
    // intended for use by rule implementations.
    __setActiveRuleExcludeSelectors,

    // Eligibility info wrapper
    getEligibilityInfo,

    // IDREF primitives
    resolveIdRefs,
    getElementByIdInTree,
    ariaOwnersOf,
    ligatureIconText,
    getTextFromIdRefs,
    getTextFromElements,
    getReflectedRefs,
    getRefElements,
    getStyleSheets,
    cssRulesOf,
    cssConditionApplies,
    selectorIndex,
    getCustomElementInternals,
    getInternalsNameInfo,
    getInternalsStateInfo,
    internalsQuestion,
    mayHaveUnreadRole,
    isNoOpHandler,
    hiddenNameText,
    hiddenNameTextHint,
    nameCause,
    langTagFix,
    hiddenCause: hiddenBy,
    nearestRole,
    nearestAriaAttr,
    roleTypo,
    embedsNonMedia,
    describeElement,
    describeMarkup,
    getTextFromIdRefsIdrefEligible,

    // ARIA-only name primitives (new)
    getAriaLabelInfo,
    getAriaLabelledByInfo,
    getAriaNameInfo,

    // Landmark-role naming (aria-label -> aria-labelledby -> title; no content fallback --
    // see getLandmarkNameInfo's own header comment for why this replaced 7 duplicated copies)
    getLandmarkNameInfo,

    // The landmark role an element exposes ('' for none), and the selector
    // for every element that can carry one; see getLandmarkRole's header.
    getLandmarkRole,
    landmarkCandidateSelector: LANDMARK_CANDIDATE_SELECTOR,

    // "Does this element have a landmark-scoping ancestor" (role-aware
    // sectioning-content/<main> check backing <header>/<footer>/<aside>'s
    // conditional implicit roles) -- re-exported from aria helpers at
    // this top level, matching getLandmarkNameInfo just above, so the
    // manual landmark-check files that used to each carry their own
    // (buggy, tag-only) copy can call helpers.hasLandmarkScopingAncestor
    // directly. See aria.hasLandmarkScopingAncestor's own header comment
    // in src/core/aria-helpers.js for the full algorithm and rationale.
    hasLandmarkScopingAncestor: aria.hasLandmarkScopingAncestor,

    // Name / description
    getAccessibleNameInfo,
    getAccessibleDescriptionInfo,

    // Text alternatives
    getTextAlternativeInfo,
    getTextAlternativeSignal,
    describeTextAlternativeSignal,
    quoteText,

    // Recursive "name from content" (accname-aligned; see getContentNameInfo header comment)
    getContentNameInfo,
    getNameFromContentInfo,
    getTextBoundaryKind,
    readViewportContent,
    isVisuallyHidden,

    // Role / focusability
    getRoleInfo,
    getFocusableInfo,
    isPresentationalRoleIgnored,

    // Event listeners added from script, as the opt-in listener hook
    // (listenerHookScript) records them.
    getEventListenerInfo,
    getListenerElements,

    // What live regions were given while the page ran, as the opt-in
    // live-region hook (liveRegionHookScript) records it.
    getLiveRegionRecord,
    getVisibilityHintsInfo,
    isClipHidden,
    isElementClipHidden,
    containingBlockOf,
    overflowClipAxes,
    overflowClipOutset,
    overflowClipRect,
    overflowClipWindow,
    inTopLayer,
    paintsInTopLayer,
    isInlineBox,
    runMemo,

    getAttributeInfo,

    getLabelMethod,
    getLabelStrength,

    // Real <label> elements associated with a control (a `<label for="id">`
    // pointing at it, plus a wrapping `<label>` it's the first labelable
    // descendant of), for a rule that needs the actual elements rather than
    // just a method/strength classification. See this function's own
    // definition above for the full algorithm and why it doesn't use the
    // native `.labels`/`.control` pair.
    getAssociatedLabelElements,
    // The name a control's associated <label>s give it, joined in document
    // order (HTML-AAM), each read as accname reads a label.
    getAssociatedLabelsNameInfo,
    getSvgChildText,
    getNativeHostNameInfo,

    // Whether a <label> carries text that names its associated control
    // (own aria-name, else rendered content, else title). Shared so
    // form-control-single-label and form-control-programmatic-label-present
    // agree on what a label is worth.
    labelContributesAccessibleName,

    // Flat-tree ancestor walk (assignedSlot-aware, then shadow host).
    // See this function's own definition above for why assignedSlot
    // must win over parentNode.
    composedParent,
    hasTruncatedAncestorWalk,
    // The flat tree, as the page renders it: children through slots, and
    // the parent a node renders in.
    flatChildNodes,
    flatChildElements,
    flatParentElement,

    // Perf counters (only populated when opts.perfStats === true)
    getPerfStats,
    resetPerfStats,

    reportOccurrence,
    resolveTieredOutcome,

    contrast,
    aria
  };
}

module.exports = {
  normalizeSelectorList,
  describeOptionValue,
  resolveContextRoots,
  createDomHelpers
};

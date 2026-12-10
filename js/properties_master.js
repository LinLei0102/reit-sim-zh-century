/* ============================================================================
   REIT SIM 2.0 — PROPERTY MASTER LIST
   ----------------------------------------------------------------------------
   THE SINGLE SOURCE OF TRUTH for every building in Riverton.
   The map, the properties tab, the rivals and the engine all read from here.
   Nothing generates properties from a random seed any more.

   Locked against REIT_SIM_DESIGN_DOC_v2.md section C.3.1:
     player 4 · rivals 12 (4 each) · private unlisted 20 · private listed 4 = 40
     plus 6 development lots (2 open at start)

   SKELETON STATUS — what is done and what is yours:
     DONE   ids, coordinates (all water-checked), sector, tier, zone, owner,
            listed status, value, cap rate, occupancy, photo key, cost basis
     YOURS  `name`   placeholder names, rename freely
            `story`  one or two sentences of history, empty for now
            `traits` mechanical quirks, empty array for now
            `owner`  reassign to rebalance the rivals

   RULES IF YOU EDIT BY HAND:
     - `noi` is NOT stored. It is derived as value * cap / 100 at load.
       Change value or cap and NOI follows automatically.
     - `ph` must exist in assets/photos/manifest.json or the card shows blank.
     - x and y are percentages of the map image. Every coordinate below sits on
       land. If you invent a new one, check it against the river first.
     - Owner counts are asserted at load. Break them and the console tells you.
   ========================================================================== */

window.PROPERTIES_MASTER = (() => {

  /* -- Owners ------------------------------------------------------------- */
  const OWNERS = {
    you:   { name: __LS('Meridian REIT'),   short: __LS('You'),        color: '#1f9d55', rival: false },
    wex:   { name: __LS('Wexmoor Properties'), short: __LS('Wexmoor'), color: '#e69500', rival: true },
    ren:   { name: __LS('Rennick Capital'), short: __LS('Rennick'),    color: '#d33b3b', rival: true },
    hal:   { name: __LS('Halden Realty'),   short: __LS('Halden'),     color: __LS('#7a5cd0'), rival: true },
    none:  { name: __LS('Private owner'),   short: __LS('Private'),    color: '#8393a3', rival: false }
  };

  /* Rival character, so their starting books are not interchangeable.
     This is flavour + the seed for their rule-based behaviour in B.6.      */
  const RIVAL_PROFILES = {
    wex:   { style: __LS('institutional'), appetite: __LS('industrial+multifamily'), risk: __LS('low'),
             note: __LS('Slow, well capitalised, buys quality and never overpays. The hardest to rattle.') },
    ren:   { style: __LS('aggressive'),    appetite: __LS('office+retail'),          risk: __LS('high'),
             note: __LS('Levered, trophy hungry, bids fast. Most exposed when rates rise.') },
    hal:   { style: __LS('yield chaser'),  appetite: __LS('suburban'),               risk: __LS('medium'),
             note: __LS('Buys cheap suburban cash flow. Fat yields until a shock lands on tier 3.') }
  };

  /* -- Zones -------------------------------------------------------------- */
  /* Geography drives tier. Tier 1 only exists in the CBD and on the riverfront. */
  const ZONES = {
    cbd:        __LS('Central Business District'),
    riverfront: __LS('Riverfront'),
    midtown:    __LS('Midtown'),
    westside:   __LS('West Side'),
    southside:  __LS('South Side'),
    northend:   __LS('North End')
  };

  /* -- Properties --------------------------------------------------------- */
  /* t  = sector      ti = tier        o = owner      ph = photo key
     v  = value $M    cap = cap rate % occ = occupancy %
     x,y = map position as % of image  basis = original cost $M
     held = quarters owned (player + rivals)                                 */

  const P = [

    /* ===== OFFICE (10) =================================================== */
    { id:__LS('off_01'), n:__LS('Meridian Tower'),          t:__LS('office'), ti:__LS('tier1'),    z:__LS('cbd'),
      o:__LS('ren') ,  x:78.7, y:42.4, v:128, cap:7.8, occ:91, ph:__LS('office_tier1_a'),
      listed:false, basis:118.0, held:9,  status:__LS('active'), traits:[], story:'' },

    { id:__LS('off_02'), n:__LS('One Riverfront Plaza'),    t:__LS('office'), ti:__LS('tier1'),    z:__LS('riverfront'),
      o:__LS('none'),  x:82.5, y:61.5, v:112, cap:8.1, occ:87, ph:__LS('office_tier1_b'),
      listed:true, ask:118.0, qlist:2, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    { id:__LS('off_03'), n:__LS('Keystone Building'),       t:__LS('office'), ti:__LS('tier2'),    z:__LS('midtown'),
      o:__LS('you'),   x:42.6, y:44.4, v:52,  cap:8.4, occ:90, ph:__LS('office_tier2_a'),
      listed:false, basis:47.0,  held:6,  status:__LS('active'), traits:[], story:'' },

    { id:__LS('off_04'), n:__LS('The Landmark'),            t:__LS('office'), ti:__LS('tier2'),    z:__LS('midtown'),
      o:__LS('none'),  x:62.5, y:36.1, v:61,  cap:8.2, occ:92, ph:__LS('office_tier2_b'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    { id:__LS('off_05'), n:__LS('Exchange Place'),          t:__LS('office'), ti:__LS('tier2'),    z:__LS('midtown'),
      o:__LS('wex')  , x:59.3, y:52.8, v:57,  cap:8.5, occ:88, ph:__LS('office_tier2_c'),
      listed:false, basis:52.0,  held:14, status:__LS('active'), traits:[], story:'' },

    { id:__LS('off_06'), n:__LS('Harbor Point Office'),     t:__LS('office'), ti:__LS('tier2'),    z:__LS('midtown'),
      o:__LS('none'),  x:64.0, y:58.0, v:48,  cap:8.6, occ:86, ph:__LS('office_tier2_d'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    { id:__LS('off_07'), n:__LS('Civic Center Office'),     t:__LS('office'), ti:__LS('suburban'), z:__LS('westside'),
      o:__LS('hal'),   x:12.7, y:40.9, v:29,  cap:9.5, occ:82, ph:__LS('office_suburban_a'),
      listed:false, basis:26.5,  held:7,  status:__LS('active'), traits:[], story:'' },

    { id:__LS('off_08'), n:__LS('Summit Park Office'),      t:__LS('office'), ti:__LS('suburban'), z:__LS('southside'),
      o:__LS('none'),  x:55.5, y:82.9, v:31,  cap:9.3, occ:89, ph:__LS('office_suburban_b'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    { id:__LS('off_09'), n:__LS('Westland Business Park'),  t:__LS('office'), ti:__LS('suburban'), z:__LS('westside'),
      o:__LS('none'),  x:22.3, y:57.7, v:24,  cap:9.7, occ:84, ph:__LS('office_suburban_c'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    { id:__LS('off_10'), n:__LS('Northgate Offices'),       t:__LS('office'), ti:__LS('suburban'), z:__LS('westside'),
      o:__LS('none'),  x:31.0, y:50.5, v:21,  cap:9.6, occ:80, ph:__LS('office_suburban_d'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    /* ===== RETAIL (10) =================================================== */
    { id:__LS('ret_01'), n:__LS('Fifth & Main'),            t:__LS('retail'), ti:__LS('tier1'),    z:__LS('cbd'),
      o:__LS('none'),  x:90.0, y:30.9, v:118, cap:8.4, occ:90, ph:__LS('retail_tier1_a'),
      listed:true, ask:126.0, qlist:3, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    { id:__LS('ret_02'), n:__LS('The Gallery'),             t:__LS('retail'), ti:__LS('tier1'),    z:__LS('riverfront'),
      o:__LS('ren') ,  x:86.2, y:70.9, v:104, cap:8.6, occ:88, ph:__LS('retail_tier1_b'),
      listed:false, basis:96.0,  held:5,  status:__LS('active'), traits:[], story:'' },

    { id:__LS('ret_03'), n:__LS('Union Market'),            t:__LS('retail'), ti:__LS('tier2'),    z:__LS('northend'),
      o:__LS('wex')  , x:61.8, y:28.5, v:58,  cap:9.0, occ:87, ph:__LS('retail_tier2_a'),
      listed:false, basis:54.0,  held:12, status:__LS('active'), traits:[], story:'' },

    { id:__LS('ret_04'), n:__LS('Crossroads Mall'),         t:__LS('retail'), ti:__LS('tier2'),    z:__LS('southside'),
      o:__LS('hal'),   x:60.2, y:76.6, v:64,  cap:9.2, occ:84, ph:__LS('retail_tier2_b'),
      listed:false, basis:59.0,  held:8,  status:__LS('active'), traits:[], story:'' },

    { id:__LS('ret_05'), n:__LS('Parkway Plaza'),           t:__LS('retail'), ti:__LS('tier2'),    z:__LS('southside'),
      o:__LS('none'),  x:72.5, y:73.6, v:55,  cap:9.1, occ:86, ph:__LS('retail_tier2_c'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    { id:__LS('ret_06'), n:__LS('Riverwalk Shops'),         t:__LS('retail'), ti:__LS('tier2'),    z:__LS('southside'),
      o:__LS('none'),  x:52.5, y:72.0, v:47,  cap:9.3, occ:83, ph:__LS('retail_tier2_d'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    { id:__LS('ret_07'), n:__LS('Town Center'),             t:__LS('retail'), ti:__LS('suburban'), z:__LS('westside'),
      o:__LS('you'),   x:36.6, y:57.8, v:27,  cap:10.2, occ:85, ph:__LS('retail_suburban_d'),
      listed:false, basis:24.5,  held:9,  status:__LS('active'), traits:[], story:'' },

    { id:__LS('ret_08'), n:__LS('Oakwood Mall'),            t:__LS('retail'), ti:__LS('suburban'), z:__LS('southside'),
      o:__LS('hal'),   x:75.7, y:89.6, v:22,  cap:10.4, occ:79, ph:__LS('retail_suburban_b'),
      listed:false, basis:19.5,  held:11, status:__LS('active'), traits:[], story:'' },

    { id:__LS('ret_09'), n:__LS('Market Square'),           t:__LS('retail'), ti:__LS('suburban'), z:__LS('westside'),
      o:__LS('none'),  x:34.7, y:42.2, v:19,  cap:10.5, occ:81, ph:__LS('retail_suburban_c'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    { id:__LS('ret_10'), n:__LS('Cedar Crossing'),          t:__LS('retail'), ti:__LS('suburban'), z:__LS('westside'),
      o:__LS('none'),  x:17.7, y:68.9, v:17,  cap:10.6, occ:78, ph:__LS('retail_suburban_e'),
      listed:true, ask:18.0, qlist:1, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    /* ===== MULTIFAMILY (10) ============================================== */
    { id:__LS('mfr_01'), n:__LS('Harbor Flats'),            t:__LS('multifamily'), ti:__LS('tier1'),    z:__LS('riverfront'),
      o:__LS('none'),  x:70.0, y:41.5, v:109, cap:7.2, occ:94, ph:__LS('multifamily_tier1_a'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    { id:__LS('mfr_02'), n:__LS('The Enclave'),             t:__LS('multifamily'), ti:__LS('tier1'),    z:__LS('cbd'),
      o:__LS('wex')  , x:85.3, y:20.0, v:98,  cap:7.3, occ:93, ph:__LS('multifamily_tier1_b'),
      listed:false, basis:88.0,  held:16, status:__LS('active'), traits:[], story:'' },

    { id:__LS('mfr_03'), n:__LS('The Gramercy'),            t:__LS('multifamily'), ti:__LS('tier2'),    z:__LS('midtown'),
      o:__LS('you'),   x:46.1, y:57.6, v:55,  cap:7.8, occ:91, ph:__LS('multifamily_tier2_a'),
      listed:false, basis:51.0,  held:4,  status:__LS('active'), traits:[], story:'' },

    { id:__LS('mfr_04'), n:__LS('Birchwood'),               t:__LS('multifamily'), ti:__LS('tier2'),    z:__LS('midtown'),
      o:__LS('none'),  x:57.0, y:44.0, v:61,  cap:7.7, occ:92, ph:__LS('multifamily_tier2_b'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    { id:__LS('mfr_05'), n:__LS('Lakeshore Apartments'),    t:__LS('multifamily'), ti:__LS('tier2'),    z:__LS('northend'),
      o:__LS('ren') ,  x:77.3, y:24.4, v:49,  cap:7.9, occ:90, ph:__LS('multifamily_tier2_c'),
      listed:false, basis:44.0,  held:6,  status:__LS('active'), traits:[], story:'' },

    { id:__LS('mfr_06'), n:__LS('Willow Court'),            t:__LS('multifamily'), ti:__LS('tier2'),    z:__LS('midtown'),
      o:__LS('none'),  x:45.5, y:67.5, v:44,  cap:8.0, occ:89, ph:__LS('multifamily_tier2_d'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    { id:__LS('mfr_07'), n:__LS('Uptown Flats'),            t:__LS('multifamily'), ti:__LS('suburban'), z:__LS('midtown'),
      o:__LS('none'),  x:51.0, y:34.4, v:33,  cap:8.5, occ:88, ph:__LS('multifamily_suburban_a'),
      listed:true, ask:35.0, qlist:1, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    { id:__LS('mfr_08'), n:__LS('Parkview Apartments'),     t:__LS('multifamily'), ti:__LS('suburban'), z:__LS('westside'),
      o:__LS('hal'),   x:38.5, y:65.0, v:28,  cap:8.6, occ:91, ph:__LS('multifamily_suburban_b'),
      listed:false, basis:25.0,  held:10, status:__LS('active'), traits:[], story:'' },

    { id:__LS('mfr_09'), n:__LS('Elm Street Homes'),        t:__LS('multifamily'), ti:__LS('suburban'), z:__LS('westside'),
      o:__LS('none'),  x:24.4, y:44.6, v:18,  cap:8.8, occ:93, ph:__LS('multifamily_suburban_c'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    { id:__LS('mfr_10'), n:__LS('Midtown Residences'),      t:__LS('multifamily'), ti:__LS('suburban'), z:__LS('southside'),
      o:__LS('none'),  x:23.9, y:83.8, v:20,  cap:8.7, occ:87, ph:__LS('multifamily_suburban_d'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    /* ===== INDUSTRIAL (10) =============================================== */
    { id:__LS('ind_01'), n:__LS('Ironside Works'),          t:__LS('industrial'), ti:__LS('tier1'),    z:__LS('riverfront'),
      o:__LS('none'),  x:66.4, y:49.3, v:113, cap:6.4, occ:92, ph:__LS('industrial_tier1_a'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    { id:__LS('ind_02'), n:__LS('Port Logistics Center'),   t:__LS('industrial'), ti:__LS('tier1'),    z:__LS('northend'),
      o:__LS('wex')  , x:76.2, y:16.0, v:100, cap:7.4, occ:100, ph:__LS('industrial_tier1_b'),
      listed:false, basis:84.0,  held:18, status:__LS('active'), traits:[], story:__LS('Atlas Cold Chain\u2019s frozen food hub at the port: one tenant, a 15 year lease, rent up 3% a year. Wexmoor\u2019s best building, and Eleanor knows it.') },

    { id:__LS('ind_03'), n:__LS('Metro Distribution'),      t:__LS('industrial'), ti:__LS('tier2'),    z:__LS('midtown'),
      o:__LS('you'),   x:54.8, y:62.1, v:59,  cap:7.0, occ:95, ph:__LS('industrial_tier2_a'),
      listed:false, basis:48.2,  held:11, status:__LS('active'), traits:[], story:'' },

    { id:__LS('ind_04'), n:__LS('Railyard Yard'),           t:__LS('industrial'), ti:__LS('tier2'),    z:__LS('midtown'),
      o:__LS('ren') ,  x:50.0, y:45.6, v:43,  cap:7.2, occ:91, ph:__LS('industrial_tier2_b'),
      listed:false, basis:39.0,  held:4,  status:__LS('active'), traits:[], story:'' },

    /* NAME LOCKED: the photo has "KERPER WORKS" painted on the building. Rename
       this one and the picture contradicts the card. Either keep the name or
       swap the photo first.                                                    */
    { id:__LS('ind_05'), n:__LS('Kerper Works'),            t:__LS('industrial'), ti:__LS('tier2'),    z:__LS('riverfront'),
      o:__LS('none'),  x:68.6, y:63.1, v:52,  cap:7.1, occ:93, ph:__LS('industrial_tier2_c'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    { id:__LS('ind_06'), n:__LS('Eagle Point Depot'),       t:__LS('industrial'), ti:__LS('tier2'),    z:__LS('northend'),
      o:__LS('none'),  x:67.0, y:21.0, v:46,  cap:7.3, occ:90, ph:__LS('industrial_tier2_d'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    { id:__LS('ind_07'), n:__LS('Southside Warehouse'),     t:__LS('industrial'), ti:__LS('suburban'), z:__LS('southside'),
      o:__LS('none'),  x:23.1, y:75.4, v:22,  cap:7.9, occ:90, ph:__LS('industrial_suburban_a'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    { id:__LS('ind_08'), n:__LS('Millbrook Yard'),          t:__LS('industrial'), ti:__LS('suburban'), z:__LS('westside'),
      o:__LS('none'),  x:14.3, y:50.7, v:17,  cap:8.1, occ:88, ph:__LS('industrial_suburban_b'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    { id:__LS('ind_09'), n:__LS('Dubois Freight'),          t:__LS('industrial'), ti:__LS('suburban'), z:__LS('midtown'),
      o:__LS('none'),  x:43.0, y:34.7, v:25,  cap:7.8, occ:92, ph:__LS('industrial_suburban_c'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], story:'' },

    { id:__LS('ind_10'), n:__LS('Asbury Industrial'),       t:__LS('industrial'), ti:__LS('suburban'), z:__LS('southside'),
      o:__LS('none'),  x:69.1, y:84.9, v:19,  cap:8.0, occ:86, ph:__LS('industrial_suburban_d'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], story:'' }
  ];

  /* -- Development lots ---------------------------------------------------- */
  /* C.3.2: 2 open at start, +1 roughly every 10 quarters, max 6.
     `unlockQuarter` is the quarter the auction opens. Auctions run 2 quarters. */
  const LOTS = [
    { id:__LS('lot_01'), n:__LS('Fifth Street Lot'),  z:__LS('cbd'),       zone:__LS('office'),
      x:78.8, y:53.2, cost:42, unlockQuarter:1,  ph:__LS('land_downtown_a'),  story:'' },
    { id:__LS('lot_02'), n:__LS('Grandview Lot'),     z:__LS('midtown'),   zone:__LS('multifamily'),
      x:51.1, y:25.6, cost:24, unlockQuarter:1,  ph:__LS('land_midtown_a'),   story:'' },
    { id:__LS('lot_03'), n:__LS('Southgate Lot'),     z:__LS('southside'), zone:__LS('retail'),
      x:30.0, y:71.2, cost:20, unlockQuarter:11, ph:__LS('land_suburban_a'),  story:'' },
    { id:__LS('lot_04'), n:__LS('Peninsula Lot'),     z:__LS('northend'),  zone:__LS('industrial'),
      x:72.3, y:9.0,  cost:30, unlockQuarter:21, ph:__LS('land_industrial_a'), story:'' },
    { id:__LS('lot_05'), n:__LS('Hillcrest Lot'),     z:__LS('westside'),  zone:__LS('multifamily'),
      x:36.5, y:29.3, cost:26, unlockQuarter:31, ph:__LS('land_general_a'),   story:'' },
    { id:__LS('lot_06'), n:__LS('Riverbend Lot'),     z:__LS('midtown'),   zone:__LS('office'),
      x:64.0, y:30.0, cost:34, unlockQuarter:41, ph:__LS('land_general_b'),   story:'' }
  ];

  /* Celestial Heights and the whole nephew storyline are CUT from 2.0 — they
     belong to v1 (see A.12 in the design doc). The 'supertower' photo is now
     unassigned and available: the obvious use is a genuine tier-1 trophy that
     appears on the market once, late, at a price that hurts.
     'industrial_toptier' is reserved for the superfactory if it gets made.   */
  /* Story buildings: not part of the locked 40, added by the story that
     needs them (story.js). Same fields as P.                                */
  const SPECIALS = {
    // The Harlow story (MPT): Harlow Grocers' own distribution centre, sold to
    // you in Year 2 and leased back. Worth ~$68M at market yields; Bob asks $60M.
    harlow_dc: { id:__LS('ind_hdc'), n:__LS('Harlow Distribution Centre'), t:__LS('industrial'), ti:__LS('tier2'), z:__LS('southside'),
      o:__LS('none'), x:60.0, y:70.0, v:68, cap:7.06, occ:100, ph:__LS('industrial_harlow_dc'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], noi:4.8,
      story:__LS('Harlow Grocers\' only distribution centre. Every store in the chain is fed from here.') },
    // The Rennick war: Jack Morrow's office building, sold when he retires (war.js)
    morrow_plaza: { id:__LS('off_mpz'), n:__LS('Morrow Plaza'), t:__LS('office'), ti:__LS('tier2'), z:__LS('midtown'),
      o:__LS('none'), x:72.0, y:56.0, v:45, cap:9.0, occ:96, ph:__LS('office_tier2_c'),
      listed:false, basis:null, held:null, status:__LS('active'), traits:[], noi:4.05,
      story:__LS('Built by Jack Morrow in 1986. Long leases, a lobby he still polishes himself.') }
  };

  /* -- Derived values ------------------------------------------------------ */
  /* NOI and yield-on-cost are computed, never stored. One source of truth.   */
  P.forEach(p => {
    p.noi = +(p.v * p.cap / 100).toFixed(2);
    p.yoc = p.basis ? +(p.noi / p.basis * 100).toFixed(1) : null;
  });

  /* -- Self-check ---------------------------------------------------------- */
  /* Runs at load. Any drift from the locked design shows up in the console
     immediately rather than as a weird balance problem three weeks later.    */
  function validate() {
    const errs = [];
    const count = (f) => P.filter(f).length;

    const expect = (label, got, want) => {
      if (got !== want) errs.push(__L`${label}: got ${got}, expected ${want}`);
    };

    expect(__LS('total properties'), P.length, 40);
    expect(__LS('player assets'),    count(p => p.o === 'you'), 4);
    expect(__LS('Wexmoor'),          count(p => p.o === 'wex'), 4);
    expect(__LS('Rennick'),          count(p => p.o === 'ren'), 4);
    expect(__LS('Halden'),           count(p => p.o === 'hal'), 4);
    expect(__LS('private unlisted'), count(p => p.o === 'none' && !p.listed), 20);
    expect(__LS('private listed'),   count(p => p.o === 'none' && p.listed), 4);
    expect(__LS('development lots'), LOTS.length, 6);
    expect(__LS('lots open at Q1'),  LOTS.filter(l => l.unlockQuarter === 1).length, 2);

    [__LS('office'), __LS('retail'), __LS('multifamily'), __LS('industrial')].forEach(s =>
      expect(__L`sector ${s}`, count(p => p.t === s), 10));
    expect(__LS('tier1'),    count(p => p.ti === 'tier1'), 8);
    expect(__LS('tier2'),    count(p => p.ti === 'tier2'), 16);
    expect(__LS('suburban'), count(p => p.ti === 'suburban'), 16);

    // ids must be unique
    const ids = new Set();
    [...P, ...LOTS].forEach(o => {
      if (ids.has(o.id)) errs.push(__L`duplicate id: ${o.id}`);
      ids.add(o.id);
    });

    // listed properties need an asking price
    P.filter(p => p.listed && !p.ask).forEach(p =>
      errs.push(__L`${p.id} is listed but has no ask price`));

    // anything the player or a rival owns needs a cost basis
    P.filter(p => p.o !== 'none' && !p.basis).forEach(p =>
      errs.push(__L`${p.id} is owned by ${p.o} but has no cost basis`));

    // coordinates must be on the map
    [...P, ...LOTS].forEach(o => {
      if (o.x < 5 || o.x > 95 || o.y < 5 || o.y > 95)
        errs.push(__L`${o.id} coordinate off map: ${o.x},${o.y}`);
    });

    if (errs.length) console.error(__LS('[properties_master] ') + errs.length + __LS(' problem(s):\n') + errs.join('\n'));
    else console.log(__LS('[properties_master] OK — 40 properties, 6 lots, all checks passed.'));
    return errs;
  }

  /* -- Helpers the other modules will want --------------------------------- */
  const byId      = id => P.find(p => p.id === id) || LOTS.find(l => l.id === id) || null;
  const owned     = owner => P.filter(p => p.o === owner);
  const forSale   = () => P.filter(p => p.listed);
  const openLots  = quarter => LOTS.filter(l => l.unlockQuarter <= quarter);
  const photoPath = key => 'assets/photos/' + key + __LS('.jpg');

  /* Portfolio roll-up: value, NOI, weighted cap, weighted occupancy. */
  function summarise(list) {
    const v = list.reduce((a, p) => a + p.v, 0);
    const noi = list.reduce((a, p) => a + p.noi, 0);
    return {
      count: list.length,
      value: +v.toFixed(1),
      noi:   +noi.toFixed(2),
      cap:   v ? +(noi / v * 100).toFixed(2) : 0,
      occ:   v ? +(list.reduce((a, p) => a + p.occ * p.v, 0) / v).toFixed(1) : 0
    };
  }

  validate();

  return { OWNERS, RIVAL_PROFILES, ZONES, P, LOTS, SPECIALS,
           validate, byId, owned, forSale, openLots, photoPath, summarise };
})();

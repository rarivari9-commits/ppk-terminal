// The same controls are used in EVO-5 and the examiner's file.
(() => {
  'use strict';
  const Data=globalThis.PPKQualificationData;
  const el=(tag,css,text)=>{
    const node=document.createElement(tag);
    if(css)node.className=css;
    if(text!==undefined)node.textContent=text;
    return node;
  };
  const button=(name,fn,css='')=>{
    const node=el('button',css,name);
    node.type='button';node.onclick=fn;
    return node;
  };
  const label=(node,text)=>{node.setAttribute('aria-label',text);return node;};
  const active=(node,value)=>node.setAttribute('aria-pressed',String(value));
  const svg=(tag,attrs)=>{
    const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
    return node;
  };
  // Single-role stencils double as engravings in the combined insignia.
  const glyphs={
    driver:'M12 2a10 10 0 1 1-.01 0z M12 11a2 2 0 1 1-.01 0z M2 10l8 2m4 0 8-2M3 13l7 2 1 7m2 0 1-7 7-2',
    navigator:'M16 3l-1 11-7 7 1-11zM9 10l6 4M3 12h2M19 12h2',
    pilot:'M9 4h6l2 5v5H7V9zM3 12V6h3M21 12V6h-3M8 16v4H4m12-4v4h4M10 9h4',
    hauler:'M2 7h12v10H2zM14 11h5l3 3v3h-8M5 18v2h2v-2m10 0v2h2v-2',
    ranger:'M4 3l2 7 6 5 6-5 2-7M3 8l2 2h3l1-4m6 0 1 4h3l2-2M9 13l2 7h2l2-7',
    scout:'M3 10V4h6m6 0h6v6m0 4v6h-6m-6 0H3v-6m4-2 5-4 5 4-5 4z',
    climber:'M2 19 9 5l4 9 3-6 6 11zM6 12l3-1 3 1',
    weather:'M3 8h13a3 3 0 1 0-3-3M4 12h15M3 16h10a3 3 0 1 1-3 3',
    musher:'M5 16l7-7 7 7-2 4-5-2-5 2zM4 8v2M9 4v2m6-2v2m5 2v2',
    engineer:'M4 21l8-18 8 18M6 15h12M12 2v5M3 11l2 2m14 0 2-2',
    mechanic:'M3 17 12 8l1-5 4-1-2 5 3 2 4-3-1 5-6 1-9 9z',
    electric:'M14 2 5 14h6l-1 8 9-12h-6z',
    welder:'M5 4h14v12l-7 5-7-5zM8 8h8v4H8z',
    armorer:'M5 19 17 7m-6-4 5 1 5 5-2 2-7-5zM3 18l3 3',
    radio:'M8 20l4-13 4 13M8 17h8M7 5a4 4 0 0 0 0 6M4 2a8 8 0 0 0 0 12M17 5a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12',
    cyber:'M6 6h12v12H6zM9 3v3m6-3v3m-6 12v3m6-3v3M3 9h3m12 0h3M3 15h3m12 0h3m-11-5h4v4h-4z',
    drone:'M2 7h6M16 7h6M5 8v4h14V8M9 11v5h6v-5M7 17l-2 3m12-3 2 3',
    heat:'M7 20Q1 14 9 8l1 5 4-10q10 12 2 17zM10 20l3-5 1 5',
    builder:'M3 19V9l9-6 9 6v10h-6v-6H9v6z',
    guard:'M12 3 4 6v6q1 6 8 9 7-3 8-9V6zM12 6v11',
    raider:'M4 19 19 4l1 5-9 9zM8 12l5 5M3 21l4-4',
    shooter:'M12 5a7 7 0 1 1-.1 0zM12 2v6m0 8v6M2 12h6m8 0h6',
    watch:'M2 12q10-14 20 0-10 14-20 0zM12 9a3 3 0 1 1-.1 0z',
    rescuer:'M5 5h14v14H5zM8 8h8v8H8zM3 3l5 5m8 8 5 5M3 21l5-5m8-8 5-5',
    escort:'M4 7h15l3 3-3 3H4zM12 4v3m0 6v8',
    tracker:'M10 4a6 6 0 1 1-.1 0zM15 15l6 6M8 10l2 2 3-4',
    medic:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
    surgeon:'M4 20 19 5m-8 3 5-5h5v5l-5 5zM4 14l6 6',
    pharma:'M5 13l8-8c4-5 11 2 6 6l-8 8c-5 5-11-2-6-6zM9 9l6 6',
    vet:'M3 5l8 15h2l8-15M12 3v9M8 7h8',
    botanist:'M5 18Q0 5 20 3 20 22 5 18zM3 21l12-12M10 14v-4m0 4h5',
    chemist:'M8 3h8m-6 0v7l-6 9v2h16v-2l-6-9V3M8 14h8',
    research:'M12 2l8 6-3 12-6 2-7-7 2-9zM6 6l5 6 9-4m-9 4v9',
    cook:'M6 15V12C0 11 2 4 8 6q4-7 8 0c6-2 8 5 2 6v8H6v-5h12',
    tailor:'M4 20 16 4q6-3 4 3L4 20zM3 7q8 6 14 0M11 18q3 4 9 0',
    counsel:'M4 4h16v12h-9l-5 4v-4H4zM8 9h8M8 12h4',
    captain:'M4 17V6l4 5 4-8 4 8 4-5v11zM6 20h12',
    trader:'M3 8h17l-5-5M21 16H4l5 5',
    envoy:'M3 3h13v9H9l-4 3v-3H3zM19 9h2v9h-3v3l-4-3H9v-3',
    supply:'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4m-8 4v10M8 5l8 4v5',
    courier:'M3 5h18v14H3zM3 6l9 8 9-8',
    dispatcher:'M3 4h6v6H3zM15 14h6v6h-6zM9 7h9v4m-3 6H6v-4',
    scribe:'M5 3h11l3 3v15H5zM9 9h6m-6 4h6m-6 4h4',
    evoadmin:'M2 14h20v6H2zM5 11a7 7 0 0 1 14 0M12 4v7M5 17h1m2 0h1m2 0h1m4 0h3M2 5v6M22 5v6',
    other:'M4 6l8-4 8 4v12l-8 4-8-4zM12 8v8M8 12h8'
  };
  // Occupational seals. The base is a tool, vehicle or piece of equipment
  // with room for an engraving. Coordinates here use a 48×48 cutting plate.
  // [body, raised facets, line weight]. The same ink joins all of the parts.
  const bodies={
    driver:['M24 3A21 21 0 1 1 23.99 3ZM4 23L13 25M44 23L35 25M23 45V36','M3 19L13 22V27L3 25ZM45 19L35 22V27L45 25ZM20 36H28L26 45H22Z',4],
    navigator:['M11 11A18 18 0 0 1 37 11M37 37A18 18 0 0 1 11 37M6 17V31M42 17V31','M24 0L30 11L24 9L18 11ZM24 48L30 37L24 39L18 37ZM0 24L11 19V29ZM48 24L37 19V29Z'],
    pilot:['M10 16L15 7H33L38 16V35L30 42H18L10 35ZM3 12V28L10 32M45 12V28L38 32','M7 17L0 10V4L13 14ZM41 17L48 10V4L35 14ZM15 6L20 2H28L33 6ZM17 41L20 46H28L31 41Z'],
    hauler:['M4 35V14L10 8H38L44 14V35L40 39H8ZM10 8V4H38V8M5 31H11M37 31H43','M1 17H6V27H1ZM42 17H47V27H42ZM7 39H16V45H7ZM32 39H41V45H32ZM12 10H36L39 14H9Z'],
    ranger:['M3 4L5 17L10 22V30L19 39L24 45L29 39L38 30V22L43 17L45 4M5 14L10 11L13 3M43 14L38 11L35 3M10 21L2 20M38 21L46 20','M4 18L11 22L10 16ZM44 18L37 22L38 16ZM17 37L24 39L31 37L24 46Z'],
    scout:['M3 19V11L10 4H19M29 4H38L45 11V19M45 29V37L38 44H29M19 44H10L3 37V29','M0 24L9 20V28ZM48 24L39 20V28ZM24 0L20 9H28ZM24 48L20 39H28Z'],
    climber:['M4 36L24 3L44 36M1 42L11 39H37L47 42M9 29L4 22M39 29L44 22','M24 1L16 13L24 10L32 13ZM3 45H14L12 39L2 41ZM45 45H34L36 39L46 41Z'],
    weather:['M3 11H32C41 11 39 1 34 3L32 5M1 17H9M39 17H47M1 24H10M38 24H46M3 31H9M39 31H47M45 37H16C7 37 9 47 14 45L16 43','M3 5H23V7H3ZM25 41H45V43H25Z'],
    musher:['M2 32Q8 44 24 42H40L46 36M9 37V15L15 9M39 37V15L33 9M17 37V42M31 37V42','M2 11L9 17V29L2 21ZM46 11L39 17V29L46 21ZM20 9L24 2L28 9Z'],
    engineer:['M4 44L21 6H27L44 44M11 36H37M20 6V3H28V6M3 24H9M39 24H45','M10 29V40H2ZM38 29V40H46ZM17 12H31L27 5H21Z'],
    mechanic:['M24 6A18 18 0 1 1 23.99 6Z','M19 1H29V8H19ZM19 40H29V47H19ZM1 19H8V29H1ZM40 19H47V29H40ZM4 11L11 4L16 10L10 16ZM44 11L37 4L32 10L38 16ZM4 37L11 44L16 38L10 32ZM44 37L37 44L32 38L38 32Z',4],
    electric:['M10 5H38L43 10V37L38 42H10L5 37V10ZM22 1H26M21 46H27','M1 16H10L7 22H12L2 34L5 25H1ZM47 32H38L41 26H36L46 14L43 23H47Z'],
    welder:['M6 4H42L40 33L24 44L8 33ZM10 12H38M14 37H34M1 16V24M47 16V24','M6 4H42L36 10H12ZM15 36L24 44L33 36Z'],
    armorer:['M7 32L19 42H29L41 32M14 10H34M10 13V24M38 13V24','M2 31H13L16 38H8ZM46 31H35L32 38H40ZM2 9L17 4V10L6 15ZM46 9L31 4V10L42 15ZM18 40H30V46H18Z'],
    radio:['M8 5Q-4 24 8 43M40 5Q52 24 40 43M12 12Q4 24 12 36M36 12Q44 24 36 36M18 45H30','M21 3H27V9H21ZM24 37L32 46H16Z'],
    cyber:['M10 7H38L41 10V38L38 41H10L7 38V10ZM14 2V7M24 2V7M34 2V7M14 41V46M24 41V46M34 41V46M2 14H7M2 24H7M2 34H7M41 14H46M41 24H46M41 34H46','M13 11H19L11 19V13ZM37 29V37H29Z'],
    drone:['M8 12H40M6 13V32H11L17 38H31L37 32H42V13M1 6H16M32 6H47M13 38L9 44M35 38L39 44','M6 3H11V12H6ZM37 3H42V12H37ZM16 36L20 42H28L32 36Z'],
    heat:['M10 43C-2 34 3 22 9 12L11 18M15 12L23 2L30 10M35 17L39 10Q51 33 37 43','M6 28L14 38L24 40L23 35L40 41L25 46L12 43ZM23 2L16 14L30 9Z'],
    builder:['M3 43H45M7 41V11L24 3L41 11V41M11 11H37M2 14L6 12M46 14L42 12','M1 34H12V39H1ZM47 34H36V39H47ZM17 3L24 0L31 3L24 8Z'],
    guard:['M4 10L24 3L44 10V23Q43 37 24 45Q5 37 4 23Z','M4 10H10V26L6 29ZM44 10H38V26L42 29ZM13 37L24 39L35 37L24 45Z'],
    raider:['M4 6L9 11L16 5H32L39 11L44 6M8 28L12 36L24 44L36 36L40 28','M1 13L10 17V27L5 23L6 29L1 23ZM47 13L38 17V27L43 23L42 29L47 23ZM19 37V44L24 47L29 44V37Z'],
    shooter:['M24 5A19 19 0 1 1 23.99 5ZM1 24H11M37 24H47M24 1V11M24 37V47','M3 12L7 6L13 4L5 13ZM45 36L41 42L35 44L43 35Z'],
    watch:['M2 24Q24 -7 46 24Q24 55 2 24ZM11 19Q7 24 11 29M37 19Q41 24 37 29','M20 2H28L24 7ZM20 46H28L24 41Z'],
    rescuer:['M24 5A19 19 0 1 1 23.99 5ZM6 5L13 12M42 5L35 12M6 43L13 36M42 43L35 36','M18 3H30V10H18ZM18 38H30V45H18ZM3 18H10V30H3ZM38 18H45V30H38Z'],
    escort:['M4 9H36L45 23L36 37H4L9 23ZM24 3V9M24 37V45','M4 9L10 13V35L4 37L7 23ZM36 9L47 23L36 37L40 23Z'],
    tracker:['M21 4A17 17 0 1 1 20.99 4ZM10 12Q21 1 31 12','M29 36L36 29L47 41L41 47Z'],
    medic:['M15 2H33V10H45V32H35V45H13V34H3V14H15Z','M17 2H31V9H17ZM3 17H9V31H3ZM39 17H45V31H39ZM17 39H31V45H17Z'],
    surgeon:['M4 34V15L13 6H32M16 42H35L44 33V14M2 44L10 36','M3 32L9 27V39L3 45ZM33 5L45 3L43 16L38 18L39 10L30 11Z'],
    pharma:['M5 18Q5 6 18 6H30Q43 6 43 18V30Q43 42 30 42H18Q5 42 5 30ZM11 6L5 12M37 42L43 36','M3 24H10V36L16 42L3 38ZM45 24H38V12L32 6L45 10Z'],
    vet:['M3 7L19 43H29L45 7M14 10H34M24 1V10','M3 6H11L13 24ZM45 6H37L35 24ZM14 36H34L28 45H20Z'],
    botanist:['M7 37Q-5 5 44 4Q45 50 11 39M2 46L12 36M25 5L18 13M44 20L36 27','M4 19L10 25V35L4 30ZM29 41L38 32L34 40Z'],
    chemist:['M14 4H34M17 6V12L3 36L6 43H42L45 36L31 12V6M16 11H32','M6 36L19 39L40 35V42H6Z'],
    research:['M24 1L41 9L46 28L32 44H16L2 28L7 9ZM7 9L14 13M41 9L34 13M3 28L11 26M45 28L37 26','M16 44L24 36L32 44ZM17 6L24 1L31 6L24 10Z'],
    cook:['M9 40V24C-4 20 1 5 13 10C18 0 30 0 35 10C47 5 52 20 39 24V40ZM10 35H38','M8 40H40V45H8ZM8 10L12 8L10 19L7 20ZM40 10L36 8L38 19L41 20Z'],
    tailor:['M3 21L21 3H30L43 16V29L28 44H17L3 31ZM9 8L5 12M29 3L32 7M6 40L13 33','M35 31L45 20V31L33 41ZM4 24L12 15V24L4 32Z'],
    counsel:['M4 6H44V36H28L15 45V36H4ZM10 12H13M35 12H38','M3 9H9V32H3ZM39 9H45V32H39Z'],
    captain:['M3 11L13 17L24 3L35 17L45 11L40 37H8ZM12 43H36','M3 11L12 17L9 35H5ZM45 11L36 17L39 35H43ZM18 11L24 2L30 11ZM15 39H33V43H15Z'],
    trader:['M3 18V9H42L37 3M45 30V39H6L11 45M5 32L10 16M43 16L38 32','M45 9L34 2V16ZM3 39L14 32V46Z'],
    envoy:['M3 14V5H35V10H44V35H36V44L22 36H4ZM5 15V26M39 16V28','M3 5H11V12H3ZM33 35L36 43L27 36Z'],
    supply:['M24 2L43 11V37L24 46L5 37V11ZM5 12L13 17M43 12L35 17M24 36V46','M4 11L24 2L44 11H34L24 7L14 11Z'],
    courier:['M3 7H45V41H3ZM4 8L14 18M44 8L34 18M4 40L13 31M44 40L35 31','M3 12L10 19V30L3 37ZM45 12L38 19V30L45 37Z'],
    dispatcher:['M5 5H21V9H38L43 15M43 43H27V39H10L5 33M8 19V29M40 19V29','M2 2H13V13H2ZM35 35H46V46H35ZM40 4H45V9H40ZM3 38H8V43H3Z'],
    scribe:['M6 3H32L42 13V45H6ZM32 4V13H41M13 39H32','M5 3H11V45H5Z'],
    evoadmin:['M2 14V7H18L22 11H38L44 17V35L38 41H10L4 35V24M14 46H34','M1 16H8V23H1ZM39 21H47V29H39ZM12 37H36V40H12Z']
  };
  // On longer assignments the shoulders and heel of the seal are recut.
  // Each pattern is one *half* of a continuous silhouette. The inner end
  // terminates inside the rim. No extra occupation icons or quadrants.
  const cuts={
    pilot:'M0 4L9 16V21L18 29H11L5 23V16L0 10ZM2 19L10 28H5L2 25Z',
    hauler:'M0 9H8V20H12V25H18V30H8V24H0V19H4V14H0ZM0 25H5V30H0Z',
    ranger:'M2 0L6 10L11 5L8 16L13 12L9 23L18 29H11L4 22L5 15L1 10Z',
    scout:'M1 3H15L11 8H5V18L2 22ZM1 23H6L10 27H18V30H8Z',
    climber:'M1 25L7 6L10 9L13 3L18 5L10 18L8 14L6 23L15 26V30H1Z',
    weather:'M1 7Q5 1 11 8H6L3 12V18L13 26H18V30H11L0 19ZM0 23L7 30H3L0 27Z',
    musher:'M0 4L5 8L10 22L18 28H10L1 20ZM0 24L5 27V30H2Z',
    engineer:'M1 29L6 3H9L12 12L7 9L5 19H9V22H5V26H17V30Z',
    mechanic:'M1 2L5 10H9L9 4L13 11L7 17L10 25L17 29H10L3 24V17L0 13Z',
    electric:'M0 19L10 1L7 13H11L5 23L17 30H9L0 25L4 19Z',
    welder:'M0 6H14L9 11H4V16H9L6 21L17 30H9L0 20Z',
    armorer:'M4 3H14V7H10L6 12V20L16 29H10L2 22V10H0V7Z',
    radio:'M9 0Q-5 18 12 30H17Q-1 16 13 0ZM13 7Q5 15 11 21L13 19L11 14Z',
    cyber:'M0 6H6V14H4V22L10 27H17V30H8L1 23V14H0ZM8 1H12V6H8Z',
    drone:'M0 4H15V8H9L7 22L16 29H9L2 24L4 8H0ZM0 11H2V18H0Z',
    heat:'M3 2L9 12L5 17L10 21L18 29H10L0 20L3 13Z',
    builder:'M0 18V10L13 1L15 5L4 13V18H8V23H4V26H17V30H0Z',
    guard:'M0 4L6 8V21L17 29H10L0 22ZM9 8L14 12L9 17Z',
    raider:'M0 1L11 20L6 18L18 30H11L1 24L4 23L1 18L5 19Z',
    shooter:'M5 1H8V7H13V10H8V17H5V10H0V7H5ZM1 18L4 17L10 26H18V30H8Z',
    watch:'M0 9L7 4L14 9L11 12L7 9L4 13L7 22L17 28V30H9L2 24Z',
    rescuer:'M8 3Q-7 12 8 30H18V27H10Q0 14 12 5ZM0 1L5 4L2 8Z',
    escort:'M2 2L13 8L5 12V19L12 26H18V30H10L1 21Z',
    tracker:'M0 10L4 4H11L14 8H6L4 13L7 18H10L6 23L18 29H11L1 23Z',
    medic:'M3 3H8V9H13V14H8V21L18 29H10L3 23V14H0V9H3Z',
    surgeon:'M0 3L3 2L7 21L18 29H11L4 25L1 18L3 16Z',
    pharma:'M2 6Q10 -1 12 7L5 15L8 21L17 30H11L2 24L0 12Z',
    vet:'M0 6L4 7L6 14L9 3H13L8 21L17 28V30H10L3 24Z',
    botanist:'M0 2Q14 5 7 19L18 30H11L5 23L2 17L5 18L2 9Z',
    chemist:'M1 5H14V9H10L5 19L9 23L18 30H10L0 23V18L5 9H1Z',
    research:'M4 0L10 9L7 19L16 30H10L3 25L0 12ZM2 28H5L8 31H2Z',
    cook:'M1 8Q1 3 6 6Q11 1 14 8L7 14L6 21L18 29H10L1 22L4 14Z',
    tailor:'M0 20L10 2L13 1L12 8L5 20L18 29H10ZM0 25L6 30H1Z',
    counsel:'M0 5H11V9H4V15H9L5 19L9 25L18 29H10L1 23L0 20Z',
    captain:'M0 1L6 8L10 3V13L6 18L11 24L18 27V30H9L1 21ZM0 25L6 30H0Z',
    trader:'M1 3L12 10L0 15L4 10ZM0 18H6V22L17 29H10L0 24Z',
    envoy:'M0 3H13L8 8H4V14L8 18L4 21L13 27H17V30H10L0 24Z',
    supply:'M1 6L7 3L13 6L8 10L4 8V18L11 26H18V30H9L1 22Z',
    courier:'M0 2L5 13L12 7L8 19L18 29H10L1 22ZM0 25H4L8 30H3Z',
    dispatcher:'M1 3H9V11H6V21H9V25H17V30H1V24H3V11H1Z',
    scribe:'M0 2H8L14 8H4V22L11 27H17V30H9L0 23ZM6 12H10V16H6Z',
    evoadmin:'M0 1H4V10H8V16H4V23L11 27H17V30H8L0 24V14H2V11H0ZM7 3H12V8H7Z',
    other:'M1 6L7 1L12 6L5 6L3 10V19L10 26H17V30H9L0 21Z'
  };
  // Dedicated marks for named crews. A route through a wheel, a king's
  // visor, a radio heartbeat and other shapes specific to that appointment.
  const insignia={
    'driver navigator':['M11 40A20 20 0 1 1 37 40M4 23H17M31 23H44M24 28V33M24 40V45','M7 43L22 12H26L41 43H35L24 19L13 43Z'],
    'driver pilot':['M4 12L14 3H34L44 12V34H37M4 12V34H11M11 17H37M17 8H31M24 18V29M10 24L24 30L38 24M24 30V42','M6 17H11V30L19 39V44L6 35ZM42 17H37V30L29 39V44L42 35ZM19 24H29V32H19Z'],
    'driver mechanic':['M17 5A20 20 0 1 0 43 31M6 15L17 24L24 41M9 35L17 24','M14 39L12 34L26 19L27 10L32 5L39 4L33 13L38 18L46 11L43 21L31 24Z'],
    'driver radio':['M4 31Q24 10 44 31M4 31L24 34L44 31M24 34V45M10 18Q24 6 38 18M6 11Q24 -5 42 11','M2 32L8 30L14 43L8 41ZM46 32L40 30L34 43L40 41ZM20 25H28V36H20Z'],
    'driver guard':['M5 8L24 3L43 8V24Q43 34 24 45Q5 34 5 24ZM12 24A12 12 0 1 1 36 24M12 24L24 27L36 24M24 27V36','M19 21H29V29H19Z'],
    'driver medic':['M3 32V16L11 7H36L45 16V32H38M10 32H3M19 32H29M14 29A6 6 0 1 1 13.99 29ZM34 29A6 6 0 1 1 33.99 29Z','M21 12H27V17H32V22H27V27H21V22H16V17H21ZM3 20H11L7 25H3ZM45 20H37L41 25H45Z'],
    'driver cook':['M9 25V17C-1 16 1 2 14 8Q24 -3 34 8C47 2 49 16 39 17V25M9 25H39A15 15 0 1 1 9 25ZM24 31V39','M10 26L21 30V35L11 31ZM38 26L27 30V35L37 31ZM21 25H27V35H21Z'],
    'driver captain':['M3 16L5 4L16 13L24 2L32 13L43 4L45 16M5 24H43M11 31H37M24 28V44','M3 20H45V27L32 30H16L3 27ZM10 34L20 38V44L10 40ZM38 34L28 38V44L38 40Z'],
    'driver evoadmin':['M10 28L15 19H33L38 28V36H10ZM15 36V40M33 36V40M3 13V6H16M32 6H45V13M4 23H44M15 30H17M31 30H33','M4 15H11V19H4ZM37 15H44V19H37ZM21 3H27V14H21Z'],
    'navigator captain':['M4 24L3 8L15 18L24 3L33 18L45 8L44 24M7 30H15M33 30H41M24 23V39','M24 15L31 30L24 46L17 30ZM4 26L14 29L4 33ZM44 26L34 29L44 33Z'],
    'pilot captain':['M3 22V11L13 19L24 3L35 19L45 11V22L38 29V36L29 44H19L10 36V29ZM11 21H37M18 37L24 32L30 37','M10 24L22 27V31L10 29ZM38 24L26 27V31L38 29ZM21 12H27V19H21Z'],
    'pilot evoadmin':['M9 14L18 6H30L39 14V34L32 42H16L9 34ZM13 20H35L30 27H18ZM16 35H20M28 35H32M2 7V17L8 23M46 7V17L40 23','M0 2H5V9H0ZM43 2H48V9H43ZM21 0H27V12H21Z'],
    'pilot medic':['M3 19V9L14 15M45 19V9L34 15M4 25L13 32M44 25L35 32M15 38L24 44L33 38','M19 5H29V15H38V25H29V35H19V25H10V15H19Z'],
    'pilot radio':['M7 4Q-4 18 7 32M41 4Q52 18 41 32M12 9Q6 18 12 27M36 9Q42 18 36 27M16 20L19 10H29L32 20V35L24 44L16 35Z','M16 21H32V26L24 29L16 26Z'],
    'pilot guard':['M4 9L24 3L44 9V26L35 36L24 45L13 36L4 26ZM11 18L16 12H32L37 18V28L24 37L11 28Z','M11 19H37L31 25L24 23L17 25Z'],
    'ranger scout':['M3 4L5 18L12 23M45 4L43 18L36 23M5 14L13 10L15 4M43 14L35 10L33 4M10 25Q24 8 38 25Q24 42 10 25ZM19 38L24 44L29 38','M24 17L29 25L24 33L19 25Z'],
    'ranger captain':['M4 3L6 15L14 22L24 7L34 22L42 15L44 3M5 16L3 24L13 30L24 44L35 30L45 24L43 16M14 24H34','M11 8L17 14L11 17ZM37 8L31 14L37 17ZM18 30H30L24 38Z'],
    'engineer mechanic':['M4 42L24 5L44 42M8 32H40M14 39H34M4 12L8 16M44 12L40 16','M18 2H30V10H18ZM2 20H10V28H2ZM38 20H46V28H38ZM18 21H30L24 30Z'],
    'mechanic evoadmin':['M3 8H26M3 8V31H17M42 24V31H33M11 41H37M12 21H17L20 15L24 22','M17 37L16 31L29 18V10L34 5L41 4L35 12L39 16L46 10L44 20L34 23ZM20 34H27V42H20Z'],
    'radio medic':['M9 6Q-4 24 9 42M39 6Q52 24 39 42M7 24H17L21 13L27 35L31 24H41','M20 2H28V10H20ZM20 38H28V46H20Z'],
    'radio captain':['M4 16L6 5L15 12L24 2L33 12L42 5L44 16M9 20H39M11 28Q24 40 37 28M6 35Q24 53 42 35','M20 23H28V29H20Z'],
    'radio evoadmin':['M3 27V38H45V27H3ZM9 33H12M17 33H19M35 33H39M10 20A14 14 0 0 1 38 20M4 20A20 20 0 0 1 44 20M24 17V26M15 43H33','M20 14H28V21H20Z'],
    'cyber medic':['M9 8H39V39H9ZM3 16H9M3 31H9M39 16H45M39 31H45M16 2V8M31 2V8M16 39V45M31 39V45','M20 13H28V20H35V27H28V34H20V27H13V20H20Z'],
    'guard medic':['M4 10L24 3L44 10V24Q42 37 24 45Q6 37 4 24Z','M20 12H28V19H35V27H28V34H20V27H13V19H20Z',4],
    'guard evoadmin':['M4 10L24 3L44 10V24Q42 37 24 45Q6 37 4 24ZM16 22V18A8 8 0 0 1 32 18V22M13 22H35V31H13Z','M21 24H27V35H21Z'],
    'medic surgeon':['M5 31L24 12M11 37L30 18M14 7H6V14M34 41H42V34','M21 12L30 3H45V10L32 22ZM3 37L11 45L2 46ZM24 24H30V30H36V36H30V42H24V36H18V30H24Z'],
    'medic captain':['M3 16L4 5L15 12L24 2L33 12L44 5L45 16M7 20H41M6 29H11M37 29H42','M20 24H28V30H35V38H28V45H20V38H13V30H20Z'],
    'medic evoadmin':['M4 5H44V34H4ZM14 43H34M24 36V41M9 21H16L19 14L25 28L29 21H39','M20 3H28V8H20Z'],
    'captain evoadmin':['M4 21V8L14 16L24 3L34 16L44 8V21L39 26H9ZM5 31H43V41H5ZM11 36H14M19 36H21M32 36H36','M20 16L24 11L28 16L24 22Z'],
    'driver rescuer medic':['M8 37A21 21 0 0 1 40 37M2 24H10M38 24H46M11 9L16 14M37 9L32 14M7 33L24 40L41 33M24 40V46','M20 11H28V18H35V26H28V33H20V26H13V18H20Z'],
    'driver hauler mechanic':['M2 33V14H25V33M25 19H37L46 28V33H41M6 33H2M16 33H30M10 28A6 6 0 1 1 9.99 28ZM36 28A6 6 0 1 1 35.99 28ZM3 20H15M3 9H28M35 10V4','M32 17H38L44 24H32ZM6 3H19V12H6Z'],
    'driver navigator pilot':['M4 13L16 6M44 13L32 6M5 32L19 42H29L43 32M24 29V38M6 20L13 23M42 20L35 23','M24 1L36 31L24 23L12 31ZM1 22L17 30L15 34L2 28ZM47 22L31 30L33 34L46 28Z'],
    'driver navigator mechanic':['M3 27A21 21 0 0 1 45 27M8 20H16M32 20H40M24 25V30M24 38V44','M2 41L20 13H28L46 41H37L24 19L11 41ZM8 7H14V13H8ZM34 7H40V13H34ZM0 23H6V31H0ZM42 23H48V31H42Z'],
    'driver mechanic medic':['M24 4A20 20 0 1 1 23.99 4ZM5 28H12M36 28H43M23 37V42','M20 10H28V18H35V25H28V33H20V25H13V18H20ZM1 7L7 1L14 8L8 14ZM47 7L41 1L34 8L40 14Z'],
    'driver radio evoadmin':['M4 35V21L11 14H37L44 21V35ZM8 40H15M33 40H40M10 25H16M32 25H38M14 9Q24 -2 34 9M24 10V20','M19 24H29V30H19ZM3 28H9V35H3ZM45 28H39V35H45Z'],
    'navigator ranger scout':['M3 7L5 18L13 24M45 7L43 18L35 24M5 16L12 12L14 5M43 16L36 12L34 5M10 31L24 44L38 31','M24 2L32 29L24 24L16 29ZM20 32L24 29L28 32L24 38Z'],
    'ranger scout shooter':['M4 3L6 15L12 20M44 3L42 15L36 20M6 13L14 7M42 13L34 7M24 12A15 15 0 1 1 23.99 12ZM2 27H15M33 27H46M24 6V18M24 36V46','M21 24H27V30H21Z'],
    'ranger climber rescuer medic':['M2 37L24 3L46 37M4 39H44M9 45H39M4 5L8 17L13 19M44 5L40 17L35 19','M21 17H27V23H33V29H27V35H21V29H15V23H21Z'],
    'pilot radio evoadmin':['M5 13L13 6H35L43 13V36L37 42H11L5 36ZM12 14H36L31 24H17ZM24 23V32M11 30H15M33 30H37','M1 17H8V29H1ZM47 17H40V29H47ZM17 32H31V37H17Z'],
    'pilot captain evoadmin':['M4 22V6L14 15L24 3L34 15L44 6V22L40 25V33L28 44H20L8 33V25ZM9 20H39M16 36H32','M11 24H37L34 30H14ZM21 13H27V22H21ZM0 23H5V32H0ZM48 23H43V32H48Z'],
    'driver pilot captain evoadmin':['M6 16L4 5L14 13L24 2L34 13L44 5L42 16M5 19H43V31L33 40H15L5 31ZM24 28V38M10 25L24 29L38 25M17 45H31','M20 15H28V24H20ZM1 21H8V32H1ZM47 21H40V32H47Z'],
    'mechanic welder armorer':['M5 5H43L40 34L32 42H16L8 34ZM12 13H36V22H12ZM17 29V35M24 29V35M31 29V35','M0 10H6V23H0ZM48 10H42V23H48ZM14 2H34V7H14Z'],
    'medic pharma botanist':['M11 41H35L41 25H5L11 41ZM15 46H31M24 24V10M24 18Q22 6 42 3Q41 18 24 18ZM24 23Q23 10 5 9Q7 24 24 23Z','M18 31H30V35H18Z'],
    'medic botanist research':['M23 45V31M4 25Q18 24 23 37Q8 38 4 25ZM44 25Q30 24 25 37Q40 38 44 25ZM7 18L12 7L17 5M41 18L36 7L31 5','M20 3H28V11H35V18H28V26H20V18H13V11H20Z'],
    'driver navigator mechanic captain':['M5 17L4 5L15 12L24 2L33 12L44 5L43 17M8 19H40M4 24Q7 38 17 42M44 24Q41 38 31 42M24 35V45','M10 45L21 23H27L38 45H31L24 29L17 45ZM0 25H10V31H0ZM38 25H48V31H38Z'],
    'scout weather radio drone':['M2 25Q24 -1 46 25Q24 51 2 25ZM14 10Q24 2 34 10M14 39Q24 47 34 39','M25 13L15 27H23L21 35L33 20H25Z']
  };
  // Sort on the stable catalogue, independent of click order or language.
  const rank=new Map(Data.skills.map((s,i)=>[s.id,i]));
  const metals=['captain','pilot','evoadmin'];
  function tint(node,role){
    if(metals.includes(role.id))node.dataset.metal=role.id;
    return node;
  }
  function dies(ids,small){
    const first=ids[0],initial=[glyphs[first],'',1.85];
    if(small)return [[initial,0,1]];
    if(ids.length===1)return [[initial,8,2]];
    const [main,support,unit,detail]=[...ids].sort((a,b)=>rank.get(a)-rank.get(b));
    const special=insignia[[main,support,unit,detail].filter(Boolean).join(' ')];
    if(special)return [[special,8,1]];
    const pair=insignia[main+' '+support];
    const parts=pair?[[pair,8,1]]:[[bodies[main],8,1],[[glyphs[support],'',2.35],20,1]];
    if(unit)parts.push([['',cuts[unit]],0,1,1]);
    if(detail)parts.push([['',cuts[detail]],0,1,-1]);
    return parts;
  }
  const stamps=new Map();
  function transforms(offset,scale,mirror){
    if(!mirror)return [[scale,0,0,scale,offset,offset]];
    const y=mirror<0?64:0;
    return [[1,0,0,mirror,0,y],[-1,0,0,mirror,64,y]];
  }
  // Rasterise each reusable component once. A union of masks hides all
  // internal seams and produces a single 64-pixel die. No bitmap per crew.
  function mask([design,offset,scale,mirror]){
    const key=[...design,offset,scale,mirror].join('/');
    if(stamps.has(key))return stamps.get(key);
    if(typeof Path2D==='undefined')return null;
    const c=el('canvas');c.width=c.height=64;
    const ctx=c.getContext('2d');
    if(!ctx)return null;
    const [line,solid,width=3.1]=design;
    ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';
    for(const t of transforms(offset,scale,mirror)){
      ctx.setTransform(...t);
      if(line)ctx.stroke(new Path2D(line));
      if(solid)ctx.fill(new Path2D(solid));
    }
    let pixels;
    try { pixels=ctx.getImageData(0,0,64,64).data; }
    catch { return null; } // Some privacy modes disallow reading a canvas.
    const bits=new Uint32Array(128);
    for(let i=0;i<4096;i++)if(pixels[i*4+3]>99)bits[i>>>5]|=1<<(i&31);
    stamps.set(key,bits);
    return bits;
  }
  function cast(parts){
    const bits=new Uint32Array(128);
    for(const part of parts){
      const src=mask(part);
      if(!src)return null;
      for(let i=0;i<bits.length;i++)bits[i]|=src[i];
    }
    return bits;
  }
  function etch(plate,parts,small){
    const bits=cast(parts);
    if(!bits){
      // Basic vector fallback when the display has no 2D context.
      for(const [[line,solid,width=3.1],offset,scale,mirror] of parts){
        for(const t of transforms(offset,scale,mirror)){
          const transform='matrix('+t.join(' ')+')';
          if(line)plate.append(svg('path',{d:line,stroke:'currentColor','stroke-width':width,fill:'none',transform}));
          if(solid)plate.append(svg('path',{d:solid,transform}));
        }
      }
      return;
    }
    const passes=Array(8).fill(''),size=small?24:64;
    for(let y=0;y<size;y++){
      const ink=x=>bits[2*y+(x>>>5)]&(1<<(x&31));
      for(let x=0;x<size;){
        if(!ink(x)){x++;continue;}
        const start=x;
        do{x++;}while(x<size&&ink(x));
        passes[y>>>3]+='M'+start+' '+y+'h'+(x-start)+'v1h-'+(x-start)+'z';
      }
    }
    if(small)plate.append(svg('path',{d:passes.join('')}));
    else passes.forEach((d,i)=>{if(d)plate.append(svg('path',{d,class:'q-bits',style:'--pass:'+i}));});
  }
  let serial=0;
  function emblem(roles,small=false){
    const ids=roles.map(r=>r.id),parts=ids.length?dies(ids,small):[];
    const view=small?'0 0 24 24':parts.length>1&&ids.length>2?'0 0 64 64':'4 4 56 56';
    const plate=svg('svg',{viewBox:view,class:small?'q-icon':'q-crest',fill:'currentColor','shape-rendering':'crispEdges','aria-hidden':'true'});
    if(!ids.length){
      plate.append(svg('path',{d:'M8 19V8H19M45 8H56V19M56 45V56H45M19 56H8V45M32 22V42M22 32H42',fill:'none',stroke:'currentColor','stroke-width':3,opacity:.6}));
      return plate;
    }
    const alloys=metals.filter(k=>ids.includes(k));
    if(alloys.length){
      const id='q-alloy-'+(++serial),defs=svg('defs',{});
      const gradient=svg('linearGradient',{id,x1:'0%',x2:'85%',y1:'0%',y2:'100%',gradientUnits:'userSpaceOnUse'});
      alloys.forEach((metal,n)=>{
        for(const [j,shade] of ['mid','lit','mid','deep','lit','mid'].entries()){
          const stop=svg('stop',{offset:(n+j/5)/alloys.length,'stop-color':'var(--base-stop)',style:'--delay:'+((n*6+j)*.11)+'s;--base-stop:var(--q-'+shade+')'});
          stop.setAttribute('data-metal',metal);gradient.append(stop);
        }
      });
      defs.append(gradient);plate.append(defs);plate.setAttribute('fill','url(#'+id+') currentColor');
    }
    etch(plate,parts,small);
    return plate;
  }
  function summary(host,ids,change){
    const roles=Data.lookup(ids).slice(0,4);
    const line=el('div','q-identity'),body=el('div','q-desc'),chips=el('div','q-row');
    const title=el('strong','q-title',Data.title(ids)||'Укажите ремесло конвоира');
    const metal=metals.find(id=>roles.some(r=>r.id===id));
    if(metal)line.dataset.metal=metal;
    title.setAttribute('aria-live','polite');
    body.append(title,el('div','q-detail',roles.length?'В рейсе '+roles.map(r=>r.job).join(', ')+'.':'Выберите от одной до четырёх специальностей. Из них сложатся должность и личная эмблема.'));
    if(change&&roles.some(r=>r.id==='evoadmin'))body.append(el('div','q-kit-note','Заберите EVO-5 с базы, надев маршрутный или полярный рюкзак.'));
    roles.forEach(role=>{
      chips.append(tint(change?label(button(role.name+' ×',()=>change(role.id),'q-selected'),'Убрать специальность «'+role.name+'»'):el('span','q-selected',role.name),role));
    });
    if(change)chips.append(el('span','q-number',roles.length+' / 4'));
    body.append(chips);line.append(emblem(roles),body);host.replaceChildren(line);
  }
  function skills(host,ids,onchange){
    let selected=Data.lookup(ids).slice(0,4).map(s=>s.id),filter='Все';
    const wrap=el('div','q-box'),profile=el('div'),tools=el('div','q-tools'),query=label(el('input','q-search'),'Найти специальность'),categories=el('div','q-row'),list=el('div','q-grid');
    query.type='search';query.placeholder='Поиск по названию или навыку';
    const choices=[];
    function pick(id){
      if(selected.includes(id))selected=selected.filter(s=>s!==id);
      else if(selected.length<4)selected.push(id);
      else return;
      reflect();onchange([...selected]);
    }
    function reflect(){
      summary(profile,selected,pick);
      for(const [node,id] of choices){const yes=selected.includes(id);active(node,yes);node.disabled=!yes&&selected.length>=4;}
    }
    const empty=el('div','q-detail','Ничего не найдено. Измените запрос или выберите «Все».');
    function show(){
      const find=query.value.trim().toLowerCase().replace(/ё/g,'е');
      for(const child of categories.children)active(child,child.textContent===filter);
      for(const [node,,skill] of choices)node.hidden=(filter!=='Все'&&skill.category!==filter)||!(skill.name+' '+skill.job).toLowerCase().replace(/ё/g,'е').includes(find);
      empty.hidden=choices.some(([node])=>!node.hidden);
    }
    for(const name of new Set(['Все',...Data.skills.map(s=>s.category)]))categories.append(button(name,()=>{filter=name;show();},'q-filter'));
    for(const s of Data.skills){
      const choice=button('',()=>pick(s.id),'q-choice');
      tint(choice,s);
      choice.append(emblem([s],true),el('strong','',s.name),el('span','q-detail',s.job));
      choices.push([choice,s.id,s]);list.append(choice);
    }
    query.oninput=show;tools.append(query,categories);
    wrap.append(profile,tools,list,empty);host.replaceChildren(wrap);reflect();show();
  }

  const fmt=n=>n==null?'—':(n>0?'+':'')+n;
  const percent=n=>((n+10)*5)+'%';
  const normal=Data.normalize;
  function rating(host,initial,onchange,reference,options={}){
    const edit=typeof onchange==='function';
    const self=reference?normal(reference):null;
    const value=normal(initial);
    const required=edit&&Array.isArray(options.required)?options.required:[];
    const noPilot=edit&&options.pilot===false;
    const needsPilot=id=>noPilot&&id==='titan';
    const blocked=id=>edit&&(needsPilot(id)||(options.noVehicles&&Data.transportIds.includes(id))||(options.noProperty&&id==='property'));
    function constrain(){
      value.marks=value.marks.filter(id=>!blocked(id));
      if(noPilot&&value.marks.includes('piloting')){
        const doc=value.documents.piloting??={issuer:''};
        doc.fake=true;
      }
      for(const id of required)if(!blocked(id)&&!value.marks.includes(id)&&Data.marks.some(m=>m.id===id))value.marks.push(id);
    }
    const originalMarks=JSON.stringify(value);
    constrain();
    const wrap=el('div','q-box q-aes'),head=el('div','q-row q-head'),counter=el('span','q-number');
    const sync=[],info=el('div','q-detail',edit?'Оценивайте от лица персонажа. Нажмите на деление или введите число от −10 до +10. Ноль означает нейтральную оценку.':'−10 соответствует левому полюсу, +10 правому. Ноль означает нейтральную оценку.');
    if(self){
      wrap.classList.add('q-paired');
      info.className='q-row q-detail';info.textContent='';
      info.append(el('span','q-self','○ Конвоир'),el('span','q-gm','◆ Комиссия'));
    }
    function update(emit=true){
      constrain();
      counter.textContent=value.scores.filter(n=>n!==null).length+' / '+Data.scales.length;
      for(const draw of sync)draw();
      if(emit&&edit)onchange(normal(value));
    }
    head.append(el('strong','q-section',self?'Оценочные шкалы':'Самооценка'),counter);
    if(edit){
      head.append(button('Остальные — 0',()=>{value.scores=value.scores.map(n=>n??0);update();},'q-filter'));
      if(self)head.append(button('Совпадает с конвоиром',()=>{Object.assign(value,normal(self));update();},'q-filter'));
    }
    wrap.append(head,info);
    const scales=el('div','q-scales');
    function meter(left,right,get,set,other){
      const row=el('div','q-scale'),labels=el('div','q-endpoints'),levels=el('span','q-values'),track=el('div','q-track');
      const current=el(edit?'input':'span',self?'q-gm':'q-self');
      const rail=el('div','q-rail'),cells=[];
      const title=left+' / '+right+(self?' · комиссия':'');
      const write=n=>{
        if(n===get())return;
        set(n);update();
        if(n!=null)globalThis.EvoCue?.('slider',n);
      };
      if(self)levels.append(el('span','q-self','○ '+fmt(other)));
      levels.append(current);
      labels.append(el('span','',left),levels,el('span','',right));
      for(let n=-10;n<=10;n++){
        const cell=el('i','q-cell');
        cell.setAttribute('aria-hidden','true');cell.title=fmt(n);
        if(n===other)cell.classList.add('q-origin');
        cells.push(cell);rail.append(cell);
      }
      track.append(rail);
      if(edit){
        Object.assign(current,{type:'number',min:'-10',max:'10',step:'1',placeholder:'—'});
        label(current,title+' от −10 до +10');
        current.onfocus=()=>current.select();
        current.oninput=()=>{
          if(current.value==='')write(null);
          else if(Number.isInteger(current.valueAsNumber)&&Math.abs(current.valueAsNumber)<=10)write(current.valueAsNumber);
        };
        current.onblur=()=>{current.value=String(get()??'');};
        current.onkeydown=e=>{
          if(e.key==='Enter'){e.preventDefault();current.blur();}
          if(e.key.startsWith('Arrow'))e.stopPropagation();
        };
        rail.tabIndex=0;rail.setAttribute('role','slider');rail.setAttribute('aria-valuemin','-10');rail.setAttribute('aria-valuemax','10');label(rail,title);
        function choose(e){
          const rect=rail.getBoundingClientRect();
          write(Math.min(10,Math.max(-10,Math.floor((e.clientX-rect.left)*21/rect.width)-10)));
        }
        rail.onpointerdown=e=>{
          if(e.button!==0||!e.isPrimary)return;
          rail.setPointerCapture(e.pointerId);choose(e);
        };
        rail.onpointermove=e=>{if(rail.hasPointerCapture(e.pointerId))choose(e);};
        rail.onkeydown=e=>{
          const move={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,PageUp:5,PageDown:-5}[e.key];
          const target=move?Math.min(10,Math.max(-10,(get()??0)+move)):({Home:-10,End:10,'0':0,Enter:0,' ':0,Delete:null,Backspace:null})[e.key];
          if(target===undefined)return;
          e.preventDefault();e.stopPropagation();write(target);
        };
        track.append(label(button('0',()=>write(0),'q-zero'),'Нейтрально · '+title));
      }
      row.append(labels,track);
      sync.push(()=>{
        const n=get();
        if(edit){
          if(document.activeElement!==current)current.value=String(n??'');
          rail.setAttribute('aria-valuenow',String(n??0));
          rail.setAttribute('aria-valuetext',n==null?'Оценка не выставлена':fmt(n));
        }else current.textContent=(self?'◆ ':'')+fmt(n);
        cells.forEach((cell,j)=>{
          const level=j-10;
          cell.classList.toggle('q-lit',n!==null&&level>=Math.min(n,0)&&level<=Math.max(n,0));
          cell.classList.toggle('q-tip',n===level);
        });
      });
      return row;
    }
    Data.scales.forEach(([left,right],i)=>scales.append(meter(left,right,()=>value.scores[i],n=>{value.scores[i]=n;},self?.scores[i])));
    wrap.append(scales,el('strong','q-section','Координаты взглядов'));
    const layout=el('div','q-views'),frame=el('div','q-frame'),grid=el('div','q-map'),point=el('i','q-spot');
    const locate=(node,state)=>{
      node.hidden=state.x==null||state.y==null;
      node.style.left=percent(state.x??0);node.style.top=percent(-(state.y??0));
    };
    if(self){const first=el('i','q-reference');locate(first,self);grid.append(first);}
    grid.append(point);
    frame.append(el('span','q-top','Авторитарный'),el('span','q-left','Левый'),grid,el('span','q-right','Правый'),el('span','q-bottom','Либеральный'));
    const sliders=el('div','q-axes');
    function set(x,y){
      if(x===value.x&&y===value.y)return;
      const axis=x!==value.x?x:y;
      value.x=x;value.y=y;update();
      if(axis!=null)globalThis.EvoCue?.('slider',axis);
    }
    sliders.append(meter('−X Левый','Правый +X',()=>value.x,n=>{value.x=n;value.y??=0;},self?.x),
      meter('−Y Либеральный','Авторитарный +Y',()=>value.y,n=>{value.x??=0;value.y=n;},self?.y));
    if(edit){
      sliders.append(button('В центр',()=>set(0,0),'q-filter'),button('Снять оценку',()=>set(null,null),'q-filter'));
      grid.classList.add('q-interactive');grid.tabIndex=0;
      grid.setAttribute('role','group');label(grid,'Перемещайте точку по сетке стрелками или мышью');
      function place(event){
        const rect=grid.getBoundingClientRect();
        const coord=r=>Math.max(-10,Math.min(10,Math.round(r*20-10)));
        set(coord((event.clientX-rect.left)/rect.width),-coord((event.clientY-rect.top)/rect.height));
      }
      grid.onpointerdown=e=>{
        if(e.button!==0||!e.isPrimary)return;
        grid.setPointerCapture(e.pointerId);place(e);
      };
      grid.onpointermove=e=>{if(grid.hasPointerCapture(e.pointerId))place(e);};
      grid.onkeydown=e=>{
        const dir={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
        if(!dir)return;
        const shift=(n,d)=>Math.min(10,Math.max(-10,(n??0)+d));
        e.stopPropagation();e.preventDefault();set(shift(value.x,dir[0]),shift(value.y,dir[1]));
      };
    }
    sync.push(()=>locate(point,value));
    layout.append(frame,sliders);wrap.append(layout);
    const issuers=['Программа «Объединение»','Завод «Ульм»','Чайнотаун','Бункер Большой Мамочки'];
    const describe=d=>!d?'':!d.issuer.trim()?' · Место выдачи не указано':' · '+d.issuer+(d.fake?' · Подделка':' · Подлинник');
    function documentFields(parent,mark){
      const id=mark.id;
      const fields=el('div','q-doc'),place=label(el('select'),mark.name+' · место выдачи');
      const own=label(el('input'),mark.name+' · своё место выдачи');
      const forgery=el('label','q-flag q-forgery'),fake=el('input');
      Object.assign(own,{type:'text',placeholder:'Аванпост, город или организация',maxLength:120});
      fake.type='checkbox';fake.disabled=noPilot&&id==='piloting';
      forgery.append(fake,el('span','','Поддельный документ'));
      for(const issuer of ['Выберите место выдачи',...issuers,'Свой вариант']){
        const option=el('option','',issuer);
        option.value=issuers.includes(issuer)?issuer:issuer==='Свой вариант'?'*':'';
        place.append(option);
      }
      fields.append(el('span','q-detail','Где выдан документ'),place,own,forgery);
      parent.append(fields);
      let prev,custom='';
      const data=()=>value.documents[id]??={issuer:'',fake:false};
      fake.onchange=()=>{data().fake=fake.checked;update();};
      own.oninput=()=>{custom=data().issuer=own.value;update();};
      place.onchange=()=>{
        data().issuer=place.value==='*'?custom:place.value;
        update();
        if(place.value==='*')own.focus();
      };
      sync.push(()=>{
        const enabled=value.marks.includes(id);
        const doc=enabled?data():null;
        fields.hidden=!enabled;
        if(doc&&prev!==doc){
          custom=doc.issuer&&!issuers.includes(doc.issuer)?doc.issuer:'';
          place.value=custom?'*':doc.issuer;
        }
        prev=doc;
        if(doc){
          fake.checked=doc.fake;
          if(own.value!==custom)own.value=custom;
        }
        const manual=place.value==='*';
        own.hidden=!manual;own.required=enabled&&manual;place.required=enabled;
        place.disabled=!enabled;own.disabled=!enabled||!manual;
        const missing=enabled&&(!doc.issuer.trim()||/[\p{Cc}\p{Cf}]/u.test(doc.issuer));
        place.setAttribute('aria-invalid',String(missing&&!manual));
        own.setAttribute('aria-invalid',String(missing&&manual));
      });
    }
    for(const category of new Set(Data.marks.map(m=>m.category))){
      const group=el('div','q-marks');
      for(const mark of Data.marks.filter(m=>m.category===category)){
        const id=mark.id,has=self?.marks.includes(id),name=el('span','',mark.name);
        if(!edit){
          const own=value.marks.includes(id);
          if(!has&&!own)continue;
          const line=el('div','q-tag');line.append(name);
          if(has)line.append(el('span','q-self','○ Конвоир'+describe(self.documents[id])));
          if(own)line.append(el('span',self?'q-gm':'q-self',(self?'◆ Комиссия':'○ Конвоир')+describe(value.documents[id])));
          group.append(line);continue;
        }
        const lock=required.includes(id)||blocked(id);
        const container=el('div','q-option'),item=el('label','q-flag'),check=el('input');
        check.type='checkbox';check.disabled=!!lock;
        check.onchange=()=>{
          if(check.checked&&!value.marks.includes(id))value.marks.push(id);
          if(!check.checked)value.marks=value.marks.filter(x=>x!==id);
          update();
        };
        item.append(check,name);container.append(item);
        if(lock)name.append(el('small','q-info',needsPilot(id)?'Нужна специальность «Пилот»':required.includes(id)?'По сценарию':'Недоступно в этом сценарии'));
        if(noPilot&&id==='piloting')name.append(el('small','q-info','Без специальности «Пилот» доступна только подделка'));
        if(id==='implant')name.append(el('small','q-info','Нейроинтерфейс с точной диагностикой'));
        if(has){
          const flag=el('span','q-self','○');flag.title='Отмечено конвоиром';label(flag,flag.title);item.append(flag);
          if(self.documents[id])container.append(el('div','q-doc-note q-self','Конвоир'+describe(self.documents[id])));
        }
        if(Data.documentIds.includes(id))documentFields(container,mark);
        group.append(container);sync.push(()=>check.checked=value.marks.includes(id));
      }
      if(!group.children.length)group.append(el('span','q-detail','Нет отметок'));
      wrap.append(el('strong','q-section',category),group);
      if(category==='Транспорт'&&globalThis.PPKGarage?.mount){
        const garage=el('div','q-garage');
        wrap.append(garage);
        let last=null;
        sync.push(()=>{
          const key=Data.transportIds.filter(id=>value.marks.includes(id)).join(' ');
          if(key===last)return;
          last=key;
          globalThis.PPKGarage.mount(garage,[...value.marks]);
        });
      }
    }
    host.replaceChildren(wrap);update(originalMarks!==JSON.stringify(value));
  }
  globalThis.PPKQualifications=Object.freeze({
    blank:Data.blank,complete:Data.complete,normalize:Data.normalize,documentsComplete:Data.documentsComplete,title:Data.title,skills,summary,rating,
    compare(host,player,committee){rating(host,committee||player,null,committee?player:null);}
  });
})();

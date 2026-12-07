(() => {
  'use strict';

  const sources = {
    channel: 'https://www.youtube.com/@LaMulligang',
    clubVideo: 'https://www.youtube.com/watch?v=9MsWv9GwRrc&t=418s',
    driverVideo: 'https://www.youtube.com/watch?v=9MsWv9GwRrc&t=186s',
    ironVideo: 'https://www.youtube.com/shorts/APrYi65v5wc',
    teeVideo: 'https://www.youtube.com/shorts/ZM2tzx_8uwc',
    puttVideo: 'https://www.youtube.com/shorts/caZQLV5c_98',
    wedgeVideo: 'https://www.youtube.com/watch?v=OvdCo_v31d8&t=303s',
    layupVideo: 'https://www.youtube.com/shorts/YGwY8KxBBBM',
    shotScope: 'https://mygolfspy.com/news-opinion/how-far-should-you-be-hitting-each-club-distance-data-you-should-know/',
    woods: 'https://mygolfspy.com/news-opinion/instruction/fairway-wood-distance-chart-whats-average-for-your-handicap/',
    method: 'https://v5support.shotscope.com/hc/en-us/articles/23425490591889-What-Is-P-AVG-Performance-Average-Distance',
    arccos: 'https://mygolfspy.com/news-opinion/how-far-do-golfers-your-age-hit-every-club-see-the-2026-full-bag-chart/',
    putting: 'https://www.golfmonthly.com/tips/8-ways-to-improve-your-putting-high-handicap-golfer',
    teeStudy: 'https://shotscope.com/uk/wp-content/uploads/sites/5/2025/02/How-To-Improve-With-Data-Shot-Scope-eBook.pdf#page=10'
  };

  const clubs = ['driver','m3','m5','i5','i6','i7','i8','i9','pw','gw','w56','sw'];

  // Yardas totales publicadas. Shot Scope presenta su media filtrada P-Avg.
  // El 56° comparte categoría con SW en Shot Scope. Arccos sí publica ambos por separado.
  const handicapRows = [
    [10, [259,225,203,187,171,161,150,140,127,110,98,98], 1.5],
    [15, [236,212,190,169,162,154,146,136,121,104,84,84], 1.9],
    [20, [225,196,179,162,151,146,138,129,108,94,85,85], 2.4],
    [25, [204,179,167,143,137,132,122,108,90,79,80,80], 2.9]
  ];

  // Arccos, agosto de 2025 a agosto de 2026. Una columna por edad y por club.
  const men = [
    [240,236,236,232,221,208,191], [167,164,165,164,159,151,139],
    [168,163,162,160,154,146,135], [156,152,152,150,145,138,127],
    [151,146,146,144,140,133,123], [143,139,139,136,132,126,115],
    [136,133,132,130,125,118,108], [127,125,123,121,116,109,99],
    [113,110,108,106,101,95,86], [102,97,96,94,90,85,77],
    [74,74,73,72,70,67,62], [75,75,75,74,72,69,64]
  ];
  const women = [
    [212,195,186,174,166], [126,128,119,118,112],
    [128,122,116,113,110], [null,null,null,null,null],
    [123,121,113,107,104], [119,110,104,98,94],
    [116,108,101,95,89], [108,100,94,88,82],
    [95,87,83,76,72], [null,80,77,74,69],
    [67,65,62,60,58], [68,63,61,59,58]
  ];

  const fromRow = values => Object.fromEntries(clubs.map((id,index)=>[id,values[index]]));
  const shotScope = handicapRows.map(([handicap,values,threePutts])=>({
    id:'hcp-'+handicap, label:'Hándicap '+handicap, dataset:'shotScope', distances:fromRow(values), threePutts
  }));
  function arccosByAge(group,ages,columns){
    return ages.map((age,index)=>({
      id:group.toLowerCase()+'-'+index, label:group+' '+age, dataset:'arccos',
      distances:fromRow(columns.map(values=>values[index]))
    }));
  }
  const groups = [
    {name:'Shot Scope · hombres por hándicap',profiles:shotScope},
    {name:'Arccos · hombres por edad',profiles:arccosByAge('Hombres',['15–19','20–29','30–39','40–49','50–59','60–69','70–79'],men)},
    {name:'Arccos · mujeres por edad',profiles:arccosByAge('Mujeres',['20–29','30–39','40–49','50–59','60–69'],women)}
  ];

  globalThis.ClubBenchmarks={groups,sources};
})();

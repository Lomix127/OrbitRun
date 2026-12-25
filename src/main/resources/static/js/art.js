// 16 像素原画。地图与主菜单共用角色，素材可由设置页覆盖。
const palette = {
  '#':'#110e34',w:'#fffdf8',v:'#c4c9f8',b:'#7678c6',n:'#322c6d',
  c:'#54eff9',a:'#128ebd',m:'#145483',r:'#fa485f',d:'#b22756',
  p:'#ff96a3',y:'#ffcf53',o:'#f48635',s:'#5e497f'
};
const sprites = {
  pilot: [
    '      ######    ',
    '    ##wwwwww##  ',
    '   #vwwwvvvvww# ',
    '   #wwv######w# ',
    '  #wwv#ccwwccc##',
    '  #vwv#caacaaac#',
    '  #vbb#ammmmmaa#',
    ' ##vvv#mmmmmmmn#',
    '#cn#vvb#######b#',
    '#aa##bbvvvwwvb# ',
    '#mnw#rrrddrr##  ',
    '#nbvv#wwcav#ww# ',
    ' ##bb#vwmnv#vv# ',
    '   ##vvbbbvv##  ',
    '   #vwb###vwv#  ',
    '   ####   ####  '
  ],
  bot: [
    '  ##        ##  ',
    ' #pr#      #rp# ',
    ' #rrr######rrr# ',
    ' #rrpppppppprr# ',
    ' #drprrrrrrrrd# ',
    '##dr########rd##',
    '#rd#nnnnnnnn#dr#',
    '#pd#yrnnnnry#dp#',
    '#rd#ryrnnryr#dr#',
    '##dd#nnnnnn#dd##',
    '  #dd######dd#  ',
    '   ##drrrrd##   ',
    '    ##dddd##    ',
    '      #yy#      ',
    '      #oo#      ',
    '       oo       '
  ]
};

export function sprite(ctx, name, x, y, size, flip = false, custom) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(flip ? -1 : 1, 1);
  if (custom?.naturalWidth) {
    ctx.drawImage(custom, -size / 2, -size / 2, size, size);
  } else {
    const k = size / 16;
    sprites[name].forEach((line, j) => {
      [...line].forEach((c, i) => {
        if (c === ' ') return;
        ctx.fillStyle = palette[c];
        ctx.fillRect(Math.floor((i-8)*k), Math.floor((j-8)*k), Math.ceil(k), Math.ceil(k));
      });
    });
  }
  ctx.restore();
}

export function star(ctx,x,y,k,color) {
  ctx.fillStyle = color;
  ctx.fillRect(x-k,y,2*k+1,1);
  ctx.fillRect(x,y-k,1,2*k+1);
  if (k > 2) ctx.fillRect(x-1,y-1,3,3);
}

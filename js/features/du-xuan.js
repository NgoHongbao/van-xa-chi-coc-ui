const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const shell = document.querySelector('#app-shell');

// The lion and the letter are separate buttons, so neither action triggers the other.
const lion = shell.querySelector('.spring-lion');
const wishes = ['Vạn sự như ý', 'Phúc lộc đầy nhà', 'Tấn tài tấn lộc', 'Bang hội hưng thịnh', 'Bình an cả năm'];
let wish = 0;
let endDance;
lion.addEventListener('click', () => {
  clearTimeout(endDance);
  const scroll = lion.querySelector('span');
  scroll.textContent = wishes[wish++ % wishes.length];
  lion.classList.add('dancing');
  if (!reduce.matches) {
    lion.getAnimations({subtree:true}).forEach(animation => { animation.currentTime = 0; });
  }
  endDance = setTimeout(() => lion.classList.remove('dancing'), 3400);
});

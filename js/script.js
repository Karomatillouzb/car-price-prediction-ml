//for animation spider-man

window.addEventListener("DOMContentLoaded", () => {
  const spider = document.querySelector(".spider");

  if (spider) {
    window.setTimeout(() => {
      spider.classList.add("is-visible");
    }, 600);
  }
});
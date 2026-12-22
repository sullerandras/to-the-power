// Loads the game rules into Node (the browser loads the same files with <script>).
['core', 'jokers', 'content', 'game'].forEach(f => require(`../js/${f}.js`));
module.exports = globalThis.BX;

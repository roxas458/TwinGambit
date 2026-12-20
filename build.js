// Bundle the local scripts and styles so the game can travel as one offline file.
const fs = require('node:fs')
const read = file => fs.readFileSync(file, 'utf8')
const html = read('index.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, file) => '<style>'+read(file)+'</style>')
  .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => '<script>'+read(file)+'</script>')
fs.writeFileSync('TwinGambit.html',html)

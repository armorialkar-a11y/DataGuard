import {copyFileSync} from 'node:fs'
for(const file of ['dashboard.js','dashboard.css']) copyFileSync('pages/'+file,file)
for(const file of ['demo.csv','index.html']) copyFileSync(file,'pages/'+file)

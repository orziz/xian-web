import {build} from 'esbuild'

// Compile related entries together so they share one set of module-level caches.
export async function loadSource(...modules){
  const contents=modules.map(name=>"export * from './src/"+name+".ts'").join('\n')
  const {outputFiles}=await build({
    stdin:{contents,resolveDir:process.cwd()},
    bundle:true,write:false,format:'esm',platform:'node',
  })
  return import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
}

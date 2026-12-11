import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const cloud=readFileSync(new URL('../cloud/cloud.mjs',import.meta.url),'utf8');
test('tela inicial e treino usam o mesmo seletor CFOP',()=>{assert.match(app,/page='train'/);assert.match(app,/if\(page==='train'&&!f2lMode\)return trainingLanding\(\)/);assert.match(app,/Domine cada etapa do/);assert.match(app,/Bibliotecas publicadas/);});
test('perfil acessível pelo cabeçalho da tela inicial, sem repetir o atalho no Studio',()=>{const home=readFileSync(new URL('../../index.html',import.meta.url),'utf8');assert.match(home,/href="studio.html\?page=profile&amp;v=5\.12"/);assert.doesNotMatch(app,/\+accountHeader\(\)/);assert.match(app,/if\(page==='profile'\)return/);});
test('nenhum perfil exibe SQL, IDs ou instruções de backend',()=>{const panel=cloud.slice(cloud.indexOf('export function cloudPanel('));assert.doesNotMatch(panel,/migração SQL|service_role|secret nesta página|Estado:|Projeto: /);assert.doesNotMatch(panel,/account-advanced|Projeto conectado|Identificador da conta|data-cloud="copyid"/);assert.match(panel,/Continuar com Google/);});

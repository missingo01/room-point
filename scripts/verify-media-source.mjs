import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

// Docker export contains transpiled JavaScript in .ts files. Compare complete
// executable syntax trees after TypeScript erasure, not formatting or comments.
// Keep names, literal values, operators, declaration scope and child order.
export function executableSource(source) {
  const compiled=ts.transpileModule(source,{fileName:"source.ts",reportDiagnostics:true,
    compilerOptions:{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,removeComments:true,verbatimModuleSyntax:true}});
  if(compiled.diagnostics?.some(d=>d.category===ts.DiagnosticCategory.Error))throw new Error("Invalid exported source");
  const tree=ts.createSourceFile("source.js",compiled.outputText,ts.ScriptTarget.ESNext,true,ts.ScriptKind.JS);
  if(tree.parseDiagnostics.length)throw new Error("Invalid exported JavaScript");
  const visit=node=>{
    // SWC removes redundant expression parentheses. Parsed operator trees retain
    // grouping; keep directive parentheses and optional-chain boundaries below.
    if(ts.isParenthesizedExpression(node)&&!ts.isStringLiteral(node.expression))return visit(node.expression);
    const result={kind:ts.SyntaxKind[node.kind]};
    if(node.flags&ts.NodeFlags.OptionalChain)result.optionalChain=true;
    if(ts.isIdentifier(node)||ts.isPrivateIdentifier(node))result.name=String(node.escapedText);
    if(ts.isLiteralExpression(node)||[ts.SyntaxKind.TemplateHead,ts.SyntaxKind.TemplateMiddle,ts.SyntaxKind.TemplateTail].includes(node.kind)){
      result.value=node.text;if(node.rawText!==undefined)result.raw=node.rawText;
    }
    if(typeof node.operator==="number")result.operator=ts.SyntaxKind[node.operator];
    if(ts.isVariableDeclarationList(node))result.scope=node.flags&(ts.NodeFlags.Let|ts.NodeFlags.Const|ts.NodeFlags.Using|ts.NodeFlags.AwaitUsing);
    result.children=[];ts.forEachChild(node,child=>{result.children.push(visit(child));});
    return result;
  };
  return JSON.stringify(visit(tree));
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const expected=resolve(dirname(fileURLToPath(import.meta.url)),"../supabase/functions"),actual=resolve(process.argv[2]);
  const files=["api/index.ts","retention/index.ts","_shared/authorization.ts","_shared/validation.ts","_shared/public-listing.ts","_shared/moderation-queue.ts","_shared/moderation-decision.ts","_shared/audit-history.ts","_shared/discovery.ts",
    "media-processor/index.ts","_shared/media/policy.ts","_shared/media/io.ts","_shared/media/normalize.ts","_shared/media/srgb-profile.ts","_shared/media/cleanup.ts"];
  for(const file of files)assert.equal(executableSource(readFileSync(join(actual,file),"utf8")),executableSource(readFileSync(join(expected,file),"utf8")),"Hosted executable source mismatch: "+file);
  console.log(`Verified executable syntax of ${files.length} deployed application/media source files.`);
}

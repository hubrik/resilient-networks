// `{count && <Button />}` draws a bare 0 when the count is 0. A phone closes the
// app on text outside <Text>, so a number may only be drawn inside one.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import ts from 'typescript';

const TEXT = ['Text', 'P', 'H', 'Status'];

function bareNumbers(files: string[], options: ts.CompilerOptions, checked: (name: string) => boolean) {
  const program = ts.createProgram(files, options);
  const checker = program.getTypeChecker();
  const has = (type: ts.Type | undefined, flags: ts.TypeFlags) => !!type && (type.isUnion() ? type.types : [type]).some((x) => x.flags & flags);
  // ReactNode, the type of `children`, allows numbers and is the only one that allows bigint.
  // What is passed on as ReactNode is checked where it is written.
  const isNode = (type: ts.Type | undefined) => has(type, ts.TypeFlags.BigIntLike);
  const isNumber = (type: ts.Type) => has(type, ts.TypeFlags.NumberLike) && !isNode(type);
  const drawn = (node: ts.JsxExpression) => {
    if (ts.isJsxElement(node.parent)) return !TEXT.includes(node.parent.openingElement.tagName.getText());
    if (ts.isJsxFragment(node.parent)) return true;
    return node.parent.name.getText() !== 'key' && isNode(checker.getContextualType(node.expression!));
  };
  const found: string[] = [];
  for (const file of program.getSourceFiles().filter((f) => checked(f.fileName))) {
    const visit = (node: ts.Node) => {
      if (ts.isJsxExpression(node) && node.expression && drawn(node) && isNumber(checker.getTypeAtLocation(node.expression))) {
        found.push(`${file.fileName}:${file.getLineAndCharacterOfPosition(node.getStart()).line + 1}`);
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
  }
  return found;
}

test('no screen draws a bare number', () => {
  const { config } = ts.readConfigFile('tsconfig.json', ts.sys.readFile);
  const { fileNames, options } = ts.parseJsonConfigFileContent(config, ts.sys, process.cwd());
  const screens = fileNames.filter((f) => f.includes('/src/'));
  assert.ok(screens.length > 0);
  assert.deepEqual(bareNumbers(fileNames, options, (f) => screens.includes(f)), []);
});

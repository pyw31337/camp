#!/usr/bin/env node
// 지역·누락·중복·죽은 링크·요금 플래그(c.dq)와 값 보완을 발행 카탈로그에 적용한다.
// 삭제는 하지 않는다. 규칙은 lib/data-quality-flags.mjs, 테스트는 test/data-quality-flags.test.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyDataQualityFlags } from '../lib/data-quality-flags.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const file = join(root, 'camping-atlas/public/explore/data/campgrounds.json');
const camps = JSON.parse(readFileSync(file, 'utf8'));
const stats = applyDataQualityFlags(camps);
writeFileSync(file, JSON.stringify(camps));
console.log(`[data-quality] ${JSON.stringify(stats)}`);

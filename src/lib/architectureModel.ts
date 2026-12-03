/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { parse } from 'yaml';
import raw from '../../architecture/e2e.yaml?raw';

export type ArchSide = 'top' | 'right' | 'bottom' | 'left';

export interface ArchNode {
  id: string;
  label: string;
  group?: string;
  category?: string | string[];
  box?: [number, number, number, number];
  hue?: number;
  cols?: number;
  span?: number;
  rows?: number;
  children?: ArchNode[];
}

export interface ArchRelation {
  from: string;
  to: string;
  fromSide: ArchSide;
  toSide: ArchSide;
  fromPos?: number;
  toPos?: number;
  label?: string;
  both?: boolean;
}

export interface ArchModel {
  canvas: { width: number; height: number };
  blocks: ArchNode[];
  relations: ArchRelation[];
}

export const e2eModel = parse(raw) as ArchModel;

export function categoryIdsOf(node: ArchNode): string[] {
  if (!node.category) return [];
  return Array.isArray(node.category) ? node.category : [node.category];
}

export function leavesOf(node: ArchNode): ArchNode[] {
  if (!node.children) return [node];
  return node.children.flatMap(leavesOf);
}

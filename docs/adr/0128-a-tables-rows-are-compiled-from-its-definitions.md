# 0128. A table's rows are compiled from its definitions

Date: 2026-12-04. Status: accepted. Builds on ADR 0122. Plan 45.

## Context

The package run refused the table ("Missing definitions for header, footer, and row"), and the copy drew everything it was given in each outlet, so rows were duplicated (KB-170). Five components failed: Table, NoDataRow, HeaderCell, Cell and FooterCell.

## Decision

When a component has a content query for a column directive, and the column's class has content queries for cell definitions, the table draws rows of cells from definitions. Each row definition the table queries is one kind of row:

- **Its part** is the declaration whose tag's words stand in the definition's attribute.
- **Its columns** come from its first input declared as a list or an iterable.
- **Its cells** come from the column's cell definition whose attribute shares the most words with the row's.
- **Its outlet** is the outlet slot whose name shares the most words.

How often a row is drawn:
- only when the list is empty, if the table keeps only the first match of that query;
- once per item, if its class has its own type parameter;
- else once.

The run's example writes the column with each cell definition, then each row definition on an explicit template, fed three items. The copy writes the rows in one named slot prop per outlet. Outlets of two or more different directives give named slots; one directive keeps the default slot.

Files: `src/compile/domain/front/angular/{words,stand,outlets,trigger,starts}.ts`, `src/compile/domain/back/{rows,elements,mount,examples,in-place}.ts`.

## Turned down

- **Reading which row, cell and outlet belong together from the package's structure alone.** The package's code does not say it, and only the names do. Pairing by shared name words is therefore the rule. It is a heuristic against the leaning "never from names", and this ADR records that.

## Consequences

- The fresh run passed 97 of 103, up from 92. The five components above newly pass and none newly fails.
- Still failing: Slider, TabGroup, Tab, TabLink, GridTile and Step.

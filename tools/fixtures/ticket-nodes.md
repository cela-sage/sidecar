<!-- artifact
slug:    ticket-nodes
title:   Ticket nodes
state:   backlog
-->

# Ticket nodes

![The board with two columns](https://example.com/board.png)

The release is [blocked]{.tone-error} until the stage check is [done]{.tone-success}.

::columns
:::column
The left column holds a paragraph with some words.
:::
:::column
The right column holds a list:

- First item with words.
- Second item with words.

A last line closes the column.
:::
::

A line can mention ::columns in the middle of a sentence and stay a paragraph.

::callout{tone="warning"}
The stage check from Jira has not run yet.

It runs once the build is deployed.
::

## Done when

- The columns open as columns.
- The callout keeps its tone.

<!-- rv:seed
{"v": 1, "slug": "ticket-nodes", "threads": []}
-->

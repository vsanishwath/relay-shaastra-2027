# Live SQLite adapter

[Back to Relay](../README.md) · [Review workflow](operator.md)

## Demo

Run `node live-demo.js` with Node 24. Open [the loopback dashboard](http://127.0.0.1:4182/#stream) and choose **Connect live SQLite**. Choose Priority or Strict before connecting. Watch the new sample times and select the first review. The issue appears roughly six seconds after startup, then every 30 seconds. If you join mid-cycle the first review may already be available.

```mermaid
flowchart LR
  A[OS free memory] --> B[Independent producer]
  B -->|Actual insert| C[Strict measurement table]
  C -->|Type rejection| B
  B -->|Commit event frames| D[SQLite event table]
  D -->|SELECT only| E[Local reader]
  E -->|GET with cursor| F[Browser investigation]
  F --> G[Human decision and stop]
```

Only the example producer owns a writable connection. The type change is injected in the producer, the measurement is real, and the error comes from the database engine. It is a controlled failure in a live local pipeline, not an external outage. The downstream mart and dashboard represent logical dependencies. This exercise checks schema diagnosis. The numeric detector needs much longer histories than this short demo cycle.

![Live review](live-case.png)

Inspect the **Memory collector** change and the log containing the SQLite rejection. Check the proposed action and export the package. Confirm that `review.applied` remains false. **Stop** ends browser polling. Ctrl+C in the launching terminal ends the demo. The temporary database can remain under the operating system temporary directory. Restarting creates a new isolated database.

## Existing platform

Use an approved, de-identified SQLite event export on the same machine. Start Relay without the example producer. In PowerShell set the environment variable to the actual file location.

~~~powershell
$env:RELAY_SQLITE = 'C:\data\observability.sqlite'
node serve.js
~~~

Use a trusted local OS account with read-only access and a database configured for concurrent reads. The adapter requires a table named `relay_events` with `seq INTEGER PRIMARY KEY` and `frame TEXT NOT NULL`. Only the upstream exporter appends rows. Sequence numbers must be positive and increasing. Each frame contains a single JSON object in the [NDJSON format](../examples/stream.ndjson). No database credentials or paths go into the browser.

1. Publish one lineage frame containing directed producer-to-consumer edges. New lineage resets history and metric warm-up.
2. Append ordered events with ISO timestamps, source, state, component and message. Numeric events need a finite value and metric name. Explicit upper limits and failure states remain independent of score filtering.
3. Publish a signal with an ID, timestamp, component and symptom to request a review. A metric alone does not open a case. Include corroborating evidence and source change history if available.
4. Choose **Connect live SQLite**. Each review freezes the evidence collected up to its signal. Export before changing sessions.

## Boundaries

The server binds to loopback only. The browser polls a fixed same-origin GET route once a second, up to 100 rows per request. The server rejects arbitrary SQL, filenames and write methods. It opens the database with readOnly and query_only, disables extensions and refuses missing tables. The browser can read all exported frames. Use only sanitized, trusted data on a private machine. There is no authentication service.

The demo starts at the most recent cycle. A new external session reads from the beginning, so use a bounded event export. Intake stops after 30 reviews or about 2,400 frames and rejects frames over 16 KiB. Reconnection starts a new session, which may repeat earlier reviews. For longer histories, pipe normalized frames through `node stream.js`. Live browser inputs cannot fill the full 32,768-reading model history in one session.

Run `node tests/live.js` to exercise the real database path, repeated polling, missing files, failure detection, byte-for-byte source preservation and method restrictions. The connector does not authenticate to a hosted cloud account or inspect an arbitrary database schema.

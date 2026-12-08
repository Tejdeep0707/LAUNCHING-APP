import React from 'react';
import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import type { ReportSummary } from '@/server/reports/calculator';
import { formatDuration } from '@/lib/utils';

const styles = StyleSheet.create({
  page: {
    padding: 36,
    fontSize: 10,
    fontFamily: 'Helvetica',
    color: '#0f172a',
    backgroundColor: '#ffffff',
  },
  header: {
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    paddingBottom: 14,
    marginBottom: 18,
  },
  agency: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#4338ca',
  },
  title: {
    fontSize: 14,
    fontWeight: 'bold',
    marginTop: 6,
  },
  subtitle: {
    fontSize: 9,
    color: '#64748b',
    marginTop: 3,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 18,
  },
  kpiBox: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 6,
    padding: 10,
    backgroundColor: '#f8fafc',
  },
  kpiLabel: {
    fontSize: 8,
    color: '#64748b',
    textTransform: 'uppercase',
  },
  kpiValue: {
    fontSize: 14,
    fontWeight: 'bold',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: 'bold',
    marginTop: 12,
    marginBottom: 6,
    color: '#1e293b',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingVertical: 5,
  },
  muted: {
    color: '#64748b',
    fontSize: 9,
  },
  footer: {
    marginTop: 24,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    fontSize: 8,
    color: '#94a3b8',
  },
});

export function SiteCareReportPdf({
  title,
  summary,
}: {
  title: string;
  summary: ReportSummary;
}) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.agency}>{summary.agencyName}</Text>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>
            {summary.clientName ? `Client: ${summary.clientName} · ` : ''}
            Period: {summary.periodStart.slice(0, 10)} to {summary.periodEnd.slice(0, 10)}
          </Text>
        </View>

        <View style={styles.kpiRow}>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Uptime</Text>
            <Text style={styles.kpiValue}>{summary.uptimePercentage}%</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Total Downtime</Text>
            <Text style={styles.kpiValue}>{formatDuration(summary.totalDowntimeSeconds)}</Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Avg Response</Text>
            <Text style={styles.kpiValue}>
              {summary.avgResponseTimeMs !== null ? `${summary.avgResponseTimeMs} ms` : '—'}
            </Text>
          </View>
          <View style={styles.kpiBox}>
            <Text style={styles.kpiLabel}>Tasks Completed</Text>
            <Text style={styles.kpiValue}>{summary.completedTasks.length}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Monitored Websites ({summary.websites.length})</Text>
        {summary.websites.map((site, idx) => (
          <View key={idx} style={styles.row}>
            <View>
              <Text>{site.name}</Text>
              <Text style={styles.muted}>{site.url}</Text>
            </View>
            <Text style={styles.muted}>
              {site.status.toUpperCase()}
              {site.sslDaysRemaining !== null ? ` · SSL ${site.sslDaysRemaining}d` : ''}
            </Text>
          </View>
        ))}

        <Text style={styles.sectionTitle}>
          Completed Maintenance Work ({summary.completedTasks.length})
        </Text>
        {summary.completedTasks.length === 0 ? (
          <Text style={styles.muted}>No maintenance tasks recorded for this period.</Text>
        ) : (
          summary.completedTasks.map((task, idx) => (
            <View key={idx} style={styles.row}>
              <View>
                <Text>{task.title}</Text>
                <Text style={styles.muted}>
                  {task.websiteName}
                  {task.workNotes ? ` — ${task.workNotes}` : ''}
                </Text>
              </View>
              <Text style={styles.muted}>
                {task.completedAt ? task.completedAt.slice(0, 10) : ''}
              </Text>
            </View>
          ))
        )}

        <Text style={styles.sectionTitle}>Incidents ({summary.incidents.length})</Text>
        {summary.incidents.length === 0 ? (
          <Text style={styles.muted}>Zero downtime incidents recorded during this period.</Text>
        ) : (
          summary.incidents.map((inc, idx) => (
            <View key={idx} style={styles.row}>
              <View>
                <Text>{inc.websiteName}</Text>
                <Text style={styles.muted}>{inc.cause ?? 'Connection failure'}</Text>
              </View>
              <Text style={styles.muted}>
                {inc.startedAt.slice(0, 10)} · {formatDuration(inc.durationSeconds)}
              </Text>
            </View>
          ))
        )}

        <Text style={styles.footer}>
          Generated by SiteCare · {summary.totalChecks} automated checks analyzed
        </Text>
      </Page>
    </Document>
  );
}

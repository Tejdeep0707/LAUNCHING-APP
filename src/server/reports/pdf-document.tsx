import React from 'react';
import { Document, Page, Text, View, Image as PdfImage, StyleSheet } from '@react-pdf/renderer';
import { formatDuration, formatUptime } from '@/lib/utils';
import { embeddedLogo } from './logo';
import type { ReportSummary } from './calculator';

const navy = '#181e3c',
  violet = '#5145db',
  muted = '#53627a';
const styles = StyleSheet.create({
  page: {
    paddingHorizontal: 38,
    paddingTop: 40,
    paddingBottom: 65,
    color: navy,
    fontFamily: 'Helvetica',
    fontSize: 10,
    lineHeight: 1.4,
  },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  brand: { fontSize: 14, fontFamily: 'Helvetica-Bold', maxWidth: 290 },
  label: { fontSize: 8, letterSpacing: 1.1, color: violet, fontFamily: 'Helvetica-Bold' },
  hero: { backgroundColor: navy, color: 'white', borderRadius: 10, padding: 19 },
  title: { fontSize: 22, lineHeight: 1.25, fontFamily: 'Helvetica-Bold', marginBottom: 6 },
  metrics: {
    flexDirection: 'row',
    borderRadius: 8,
    backgroundColor: '#f1f3ff',
    padding: 14,
    marginTop: 12,
  },
  value: { fontFamily: 'Helvetica-Bold', fontSize: 16, marginTop: 3 },
  section: { marginTop: 21, marginBottom: 5, fontFamily: 'Helvetica-Bold', fontSize: 13 },
  line: {
    borderBottomWidth: 0.6,
    borderBottomColor: '#dce1ee',
    paddingVertical: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  caption: { fontSize: 9, color: muted, marginTop: 2 },
  footer: {
    position: 'absolute',
    top: 793,
    left: 38,
    right: 38,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#dedff0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    color: muted,
    fontSize: 8,
  },
});
function Row({ name, detail, tag }: { name: string; detail: string; tag: string }) {
  return (
    <View style={styles.line} wrap={name.length + detail.length > 500}>
      <View style={{ width: '69%' }}>
        <Text style={{ fontFamily: 'Helvetica-Bold' }}>{name}</Text>
        <Text style={styles.caption}>{detail}</Text>
      </View>
      <Text style={{ width: '29%', textAlign: 'right', fontSize: 9, color: violet }}>{tag}</Text>
    </View>
  );
}
export function SiteCareReportPdf({
  title,
  summary: s,
}: {
  title: string;
  summary: ReportSummary;
}) {
  const logo = embeddedLogo(s.agencyLogoUrl);
  const metrics = [
    ['Uptime', formatUptime(s.uptimePercentage, s.totalChecks)],
    ['Downtime', formatDuration(s.totalDowntimeSeconds)],
    ['Avg. response', s.avgResponseTimeMs == null ? 'No data' : s.avgResponseTimeMs + ' ms'],
    ['Tasks completed', String(s.completedTasks.length)],
  ];
  return (
    <Document
      title={title}
      author={s.agencyName}
      creationDate={new Date(s.periodEnd)}
      modificationDate={new Date(s.periodEnd)}
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.top}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {logo && (
              <PdfImage
                src={logo}
                style={{ width: 77, height: 31, objectFit: 'contain', marginRight: 10 }}
              />
            )}
            <Text style={styles.brand}>{s.agencyName}</Text>
          </View>
          <Text style={styles.label}>WEBSITE CARE / {s.periodStart.slice(0, 7)}</Text>
        </View>
        <View style={styles.hero}>
          <Text style={styles.title}>{title}</Text>
          <Text style={{ color: '#d9ddff' }}>
            {s.clientName ? 'Prepared for ' + s.clientName + '   /   ' : ''}
            {s.periodStart.slice(0, 10)} to {s.periodEnd.slice(0, 10)} UTC
          </Text>
        </View>
        <View style={styles.metrics}>
          {metrics.map(([label, value]) => (
            <View key={label} style={{ width: '25%' }}>
              <Text style={{ color: muted, fontSize: 9 }}>{label}</Text>
              <Text style={styles.value}>{value}</Text>
            </View>
          ))}
        </View>
        <Text style={{ ...styles.caption, marginTop: 9 }}>
          {s.totalChecks.toLocaleString('en-US')} recorded checks / 95th percentile response time{' '}
          {s.p95ResponseTimeMs == null ? 'No data' : s.p95ResponseTimeMs + ' ms'}
        </Text>
        <Text style={styles.section} minPresenceAhead={48}>
          Website health at report creation
        </Text>
        {s.websites.map((site, i) => (
          <Row
            key={i}
            name={site.name}
            detail={site.url}
            tag={
              site.status.toUpperCase() +
              '    /    ' +
              (site.sslDaysRemaining == null
                ? 'SSL unknown'
                : site.sslDaysRemaining < 0
                  ? 'SSL expired'
                  : 'SSL ' + site.sslDaysRemaining + ' days left')
            }
          />
        ))}
        <Text style={styles.section} minPresenceAhead={48}>
          Maintenance completed
        </Text>
        {!s.completedTasks.length && (
          <Text style={styles.caption}>No tasks recorded as completed.</Text>
        )}
        {s.completedTasks.map((task, i) => (
          <Row
            key={i}
            name={task.title}
            detail={task.websiteName + (task.workNotes ? '  ·  ' + task.workNotes : '')}
            tag={task.completedAt?.slice(0, 10) ?? ''}
          />
        ))}
        <Text style={styles.section} minPresenceAhead={48}>
          Incidents and recovery
        </Text>
        {!s.incidents.length && (
          <Text style={styles.caption}>No incidents recorded during this period.</Text>
        )}
        {s.incidents.map((incident, i) => (
          <Row
            key={i}
            name={incident.websiteName}
            detail={incident.cause ?? 'Connection failure'}
            tag={
              incident.startedAt.slice(0, 10) +
              '   /   ' +
              formatDuration(incident.durationSeconds) +
              (incident.resolvedAt ? '' : '   /   Open')
            }
          />
        ))}
        <Text style={{ ...styles.caption, marginTop: 14 }}>
          Uptime measures successful checks. Downtime combines confirmed incident durations across
          sites within this period.
        </Text>
        <View fixed style={styles.footer}>
          <Text>MONTHLY CARE REPORT / {s.periodStart.slice(0, 7)}</Text>
          <Text
            render={({ pageNumber, totalPages }) => 'Page ' + pageNumber + ' of ' + totalPages}
          />
        </View>
      </Page>
    </Document>
  );
}

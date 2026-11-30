import React from 'react';
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';
import type { TailoredCv } from '@/types/database';

const styles = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingBottom: 36,
    paddingHorizontal: 42,
    fontFamily: 'Helvetica',
    fontSize: 10,
    lineHeight: 1.35,
    color: '#111827',
  },
  header: {
    borderBottomWidth: 1.2,
    borderBottomColor: '#111827',
    paddingBottom: 8,
    marginBottom: 12,
    textAlign: 'center',
  },
  name: {
    fontSize: 18,
    fontFamily: 'Helvetica-Bold',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  contact: {
    fontSize: 9.5,
    color: '#374151',
  },
  section: {
    marginBottom: 11,
  },
  sectionTitle: {
    fontSize: 10.5,
    fontFamily: 'Helvetica-Bold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    borderBottomWidth: 0.75,
    borderBottomColor: '#9CA3AF',
    paddingBottom: 2,
    marginBottom: 6,
  },
  expBlock: {
    marginBottom: 7,
  },
  expHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 1,
  },
  expRole: {
    fontFamily: 'Helvetica-Bold',
    fontSize: 10,
  },
  expPeriod: {
    fontSize: 9.5,
    color: '#374151',
  },
  expCompany: {
    fontSize: 9.5,
    fontFamily: 'Helvetica-Oblique',
    color: '#374151',
    marginBottom: 3,
  },
  bulletRow: {
    flexDirection: 'row',
    marginBottom: 2,
    paddingLeft: 6,
  },
  bulletDot: {
    width: 10,
    fontSize: 10,
  },
  bulletText: {
    flex: 1,
  },
});

export function AmericanResumeDocument({ cv }: { cv: TailoredCv }) {
  return (
    <Document>
      <Page size="LETTER" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.name}>{cv.full_name}</Text>
          <Text style={styles.contact}>{cv.contact_line}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Professional Summary</Text>
          <Text>{cv.professional_summary}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Core Skills</Text>
          <Text>{cv.core_skills.join(' • ')}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Work Experience</Text>
          {cv.experience.map((item, idx) => (
            <View key={`${item.company}-${idx}`} style={styles.expBlock}>
              <View style={styles.expHeader}>
                <Text style={styles.expRole}>{item.role}</Text>
                <Text style={styles.expPeriod}>{item.period}</Text>
              </View>
              <Text style={styles.expCompany}>
                {item.company} — {item.location}
              </Text>
              {item.bullets.map((bullet, bIdx) => (
                <View key={bIdx} style={styles.bulletRow}>
                  <Text style={styles.bulletDot}>•</Text>
                  <Text style={styles.bulletText}>{bullet}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>

        {cv.certifications_and_licenses.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Licenses &amp; Certifications</Text>
            <Text>{cv.certifications_and_licenses.join(' • ')}</Text>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Languages</Text>
          <Text>{cv.languages}</Text>
        </View>
      </Page>
    </Document>
  );
}
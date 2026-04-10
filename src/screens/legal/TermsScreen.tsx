import React from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../hooks/useTheme';
import { spacing, fontSize, fontWeight } from '../../theme';

const SECTIONS = [
  {
    title: '제1조 (목적)',
    body: '이 약관은 OceanCode(이하 "회사")가 제공하는 ImageKit 애플리케이션(이하 "서비스")의 이용 조건 및 절차, 회사와 이용자 간의 권리·의무 및 책임 사항을 규정함을 목적으로 합니다.',
  },
  {
    title: '제2조 (정의)',
    body: '"서비스"란 회사가 제공하는 이미지 변환, 압축, 편집 등 이미지 처리 관련 모바일 애플리케이션 및 그에 부속된 모든 기능을 의미합니다.\n"이용자"란 이 약관에 동의하고 서비스를 이용하는 자를 말합니다.\n"프리미엄 서비스"란 이용자가 유료로 구독하여 이용할 수 있는 추가 기능을 의미합니다.',
  },
  {
    title: '제3조 (약관의 효력 및 변경)',
    body: '이 약관은 서비스 화면에 게시하거나 기타 방법으로 이용자에게 공지함으로써 효력을 발생합니다. 회사는 합리적인 사유가 발생할 경우 관련 법령에 위배되지 않는 범위에서 이 약관을 변경할 수 있으며, 변경된 약관은 공지 후 7일 이내에 효력이 발생합니다.',
  },
  {
    title: '제4조 (서비스 이용)',
    body: '서비스는 연중무휴, 1일 24시간 제공을 원칙으로 합니다. 단, 시스템 점검, 증설 및 교체, 설비 장애, 서비스 이용의 폭주 등 운영상 합리적인 이유가 있는 경우 서비스 제공이 일시적으로 중단될 수 있습니다.',
  },
  {
    title: '제5조 (이용자의 의무)',
    body: '이용자는 다음 각 호의 행위를 해서는 안 됩니다.\n① 타인의 저작권 등 지적재산권을 침해하는 이미지 업로드\n② 음란하거나 폭력적인 메시지, 화상, 음성 등을 서비스에 사용\n③ 서비스를 이용하여 얻은 정보를 회사의 사전 동의 없이 복제, 유통, 조장하는 행위\n④ 회사의 서비스 운영을 방해하는 행위\n⑤ 기타 관계 법령에 위반되는 행위',
  },
  {
    title: '제6조 (유료 서비스 및 환불)',
    body: '프리미엄 서비스는 월간 또는 평생 구독 형태로 제공됩니다. 결제는 App Store 또는 Google Play를 통해 이루어지며, 환불 정책은 각 스토어의 정책을 따릅니다. 구독을 취소하더라도 현재 구독 기간이 종료될 때까지 서비스 이용이 가능합니다.',
  },
  {
    title: '제7조 (책임 제한)',
    body: '회사는 이용자가 서비스를 이용하여 처리한 이미지의 내용 및 결과물에 대해 책임을 지지 않습니다. 회사는 서비스 이용과 관련하여 발생한 이용자의 손해에 대해 회사의 고의 또는 중대한 과실이 없는 한 책임을 지지 않습니다.',
  },
  {
    title: '제8조 (저작권)',
    body: '서비스 내 회사가 제작한 콘텐츠(아이콘, UI, 텍스트 등)에 대한 저작권은 회사에 귀속됩니다. 이용자가 업로드한 이미지의 저작권은 해당 이용자에게 귀속되며, 회사는 서비스 제공 목적으로만 이를 처리합니다.',
  },
  {
    title: '제9조 (준거법 및 재판 관할)',
    body: '이 약관은 대한민국 법령에 의하여 규정되고 이행됩니다. 서비스 이용으로 발생한 분쟁에 대해 소송이 제기될 경우 대한민국 서울중앙지방법원을 관할 법원으로 합니다.',
  },
  {
    title: '부칙',
    body: '이 약관은 2026년 4월 10일부터 적용됩니다.',
  },
];

export const TermsScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>이용약관</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[styles.lastUpdated, { color: colors.textDim }]}>
          최종 업데이트: 2026년 4월 10일
        </Text>

        {SECTIONS.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{section.title}</Text>
            <Text style={[styles.sectionBody, { color: colors.textDim }]}>{section.body}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  backBtn: { width: 40 },
  headerTitle: { fontSize: fontSize.h3, fontWeight: fontWeight.bold },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  lastUpdated: { fontSize: fontSize.caption, marginBottom: spacing.lg },
  section: { marginBottom: spacing.lg },
  sectionTitle: {
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
    marginBottom: spacing.xs,
  },
  sectionBody: {
    fontSize: fontSize.bodySmall,
    lineHeight: 22,
  },
});

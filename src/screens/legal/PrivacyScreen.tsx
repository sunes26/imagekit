import React from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../../hooks/useTheme';
import { spacing, fontSize, fontWeight } from '../../theme';

const SECTIONS = [
  {
    title: '제1조 (수집하는 개인정보 항목)',
    body: '회사는 서비스 제공을 위해 다음과 같은 개인정보를 수집합니다.\n\n[필수 항목]\n• 이메일 주소 (회원가입 및 로그인)\n• 이름 또는 닉네임\n• 기기 식별자 (서비스 개선 목적)\n\n[자동 수집 항목]\n• 앱 사용 로그, 오류 로그\n• 기기 정보 (OS 버전, 기기 모델)\n• 이미지 처리 통계 (파일 크기, 포맷 등 — 이미지 원본은 저장되지 않음)',
  },
  {
    title: '제2조 (개인정보 수집 방법)',
    body: '회사는 다음과 같은 방법으로 개인정보를 수집합니다.\n• 앱 내 회원가입 및 로그인 시 직접 입력\n• Google 소셜 로그인을 통한 연동\n• 서비스 이용 과정에서 자동 생성 및 수집',
  },
  {
    title: '제3조 (개인정보 이용 목적)',
    body: '수집한 개인정보는 다음 목적으로 이용합니다.\n• 회원 관리 및 본인 확인\n• 서비스 제공 및 기능 개선\n• 구독 관리 및 결제 처리\n• 고객 지원 및 문의 응대\n• 서비스 이용 통계 분석 (익명화 처리)',
  },
  {
    title: '제4조 (개인정보 보유 및 이용 기간)',
    body: '회사는 회원 탈퇴 시까지 개인정보를 보유합니다. 단, 관계 법령에 따라 일정 기간 보관이 필요한 경우 해당 기간 동안 보관합니다.\n\n• 소비자 불만 또는 분쟁 처리: 3년 (전자상거래법)\n• 로그인 기록: 3개월 (통신비밀보호법)',
  },
  {
    title: '제5조 (개인정보 제3자 제공)',
    body: '회사는 원칙적으로 이용자의 개인정보를 외부에 제공하지 않습니다. 다만, 다음의 경우에는 예외로 합니다.\n• 이용자가 사전에 동의한 경우\n• 법령의 규정에 따라 제공이 요구되는 경우\n\n[서비스 운영을 위한 위탁]\n• Firebase (Google LLC): 인증, 데이터베이스, 분석\n• RevenueCat Inc.: 구독 관리 및 결제 처리',
  },
  {
    title: '제6조 (이미지 데이터 처리)',
    body: '서비스를 통해 처리되는 이미지는 다음과 같이 취급됩니다.\n• 이미지는 기기 내에서 처리되며, AI 기능 사용 시 일시적으로 서버에 전송됩니다.\n• 서버 전송된 이미지는 처리 완료 즉시 삭제됩니다.\n• 처리된 이미지는 회사의 서버에 저장되지 않습니다.',
  },
  {
    title: '제7조 (이용자의 권리)',
    body: '이용자는 언제든지 다음의 권리를 행사할 수 있습니다.\n• 개인정보 조회 및 수정\n• 개인정보 삭제 (회원 탈퇴)\n• 개인정보 처리 정지 요청\n\n계정 및 데이터 삭제는 앱의 설정 > 계정 > 계정 삭제에서 직접 처리하실 수 있으며, 아래 이메일로도 요청하실 수 있습니다. 계정을 삭제하면 Firebase 인증 정보와 사용자 문서(이메일, 이름, 프리미엄 상태 등)가 삭제됩니다. Google Play 구독은 Play 스토어에서 별도로 해지하셔야 합니다.\n문의: oceancode0321@gmail.com',
  },
  {
    title: '제8조 (개인정보 보호책임자)',
    body: '회사는 개인정보 처리에 관한 업무를 총괄하는 개인정보 보호책임자를 다음과 같이 지정합니다.\n\n• 성명: OceanCode 개인정보보호팀\n• 이메일: oceancode0321@gmail.com\n\n개인정보 보호 관련 문의, 불만 처리, 피해 구제 등에 관한 사항은 위 담당자에게 문의하시기 바랍니다.',
  },
  {
    title: '제9조 (개인정보 처리방침 변경)',
    body: '이 개인정보처리방침은 시행일로부터 적용되며, 법령 및 방침에 따른 변경 내용의 추가, 삭제 및 정정이 있는 경우에는 변경 사항의 시행 7일 전부터 앱 내 공지사항을 통하여 고지합니다.',
  },
  {
    title: '부칙',
    body: '이 개인정보처리방침은 2026년 4월 10일부터 적용됩니다.',
  },
];

export const PrivacyScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>개인정보처리방침</Text>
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

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useTheme } from '../hooks/useTheme';
import { Card } from '../components/ui/Card';
import { GradientButton } from '../components/ui/GradientButton';
import { Button } from '../components/ui/Button';
import { spacing, borderRadius, fontSize, fontWeight } from '../theme';
import type { RootStackParamList } from '../navigation/types';

type ErrorRoute = RouteProp<RootStackParamList, 'Error'>;

export const ErrorScreen: React.FC = () => {
  const { colors } = useTheme();
  const navigation = useNavigation();
  const route = useRoute<ErrorRoute>();

  const fileName = route.params?.fileName ?? 'photo_2024.jpg';
  const errorCode = route.params?.errorCode ?? 'ERR_FORMAT_001';
  const operation = route.params?.operation ?? '포맷 변환 (JPG → PNG)';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.text }]}>변환 실패</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.body}>
        {/* Error icon */}
        <View style={styles.iconWrap}>
          <View style={[styles.errorCircle, { backgroundColor: `${colors.error}20` }]}>
            <Ionicons name="close-circle" size={64} color={colors.error} />
          </View>
        </View>

        <Text style={[styles.title, { color: colors.text }]}>변환에 실패했습니다</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          파일이 손상되었거나 지원하지 않는 형식입니다
        </Text>

        {/* Error detail */}
        <Card style={styles.detailCard}>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: colors.textDim }]}>파일명</Text>
            <Text style={[styles.detailValue, { color: colors.text }]}>{fileName}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: colors.textDim }]}>오류 코드</Text>
            <Text style={[styles.detailValue, { color: colors.error }]}>{errorCode}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: colors.textDim }]}>시도한 작업</Text>
            <Text style={[styles.detailValue, { color: colors.text }]}>{operation}</Text>
          </View>
        </Card>

        {/* Actions */}
        <GradientButton
          title="다시 시도하기"
          onPress={() => navigation.goBack()}
          style={styles.retryBtn}
          icon={<Ionicons name="refresh" size={18} color="#FFF" />}
        />

        <Button
          title="다른 파일 선택"
          variant="secondary"
          onPress={() => navigation.goBack()}
          style={styles.secondaryBtn}
        />

        <TouchableOpacity
          style={styles.homeLink}
          onPress={() => navigation.navigate('Main' as never)}
        >
          <Text style={[styles.homeLinkText, { color: colors.accent }]}>홈으로 돌아가기</Text>
        </TouchableOpacity>
      </View>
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
  },
  headerTitle: { fontSize: fontSize.h3, fontWeight: fontWeight.bold },

  body: { flex: 1, padding: spacing.md, alignItems: 'center' },

  iconWrap: { marginVertical: spacing.xl },
  errorCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },

  title: { fontSize: fontSize.h2, fontWeight: fontWeight.bold, marginBottom: spacing.sm },
  subtitle: { fontSize: fontSize.body, textAlign: 'center', marginBottom: spacing.lg },

  detailCard: { width: '100%', marginBottom: spacing.lg },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs + 2,
  },
  detailLabel: { fontSize: fontSize.bodySmall },
  detailValue: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.medium },

  retryBtn: { width: '100%', marginBottom: spacing.sm },
  secondaryBtn: { width: '100%', marginBottom: spacing.md },

  homeLink: { marginTop: spacing.sm },
  homeLinkText: { fontSize: fontSize.bodySmall, fontWeight: fontWeight.medium },
});

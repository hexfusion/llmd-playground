{{- define "playground.fullname" -}}
{{- .Release.Name | trunc 63 | trimSuffix "-" -}}
{{- end -}}

{{- define "playground.labels" -}}
app.kubernetes.io/name: llmd-playground
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end -}}

{{- define "playground.vllmUrl" -}}
{{- if .Values.backend.vllmUrl -}}
{{ .Values.backend.vllmUrl }}
{{- else -}}
http://{{ include "playground.fullname" . }}-vllm:{{ .Values.vllm.port }}
{{- end -}}
{{- end -}}

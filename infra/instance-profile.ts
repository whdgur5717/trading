import aws from "@pulumi/aws"
import pulumi from "@pulumi/pulumi"

export function instanceProfile(name: string) {
  const role = new aws.iam.Role(name, {
    assumeRolePolicy: aws.iam.assumeRolePolicyForPrincipal({
      Service: "ec2.amazonaws.com",
    }),
  })
  const ssm = new aws.iam.RolePolicyAttachment(`${name}-ssm`, {
    role: role.name,
    policyArn: "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore",
  })
  // SSM 관리형 정책에는 모든 파라미터의 조회 권한이 포함된다.
  const denySecrets = new aws.iam.RolePolicy(`${name}-deny-secrets`, {
    role: role.name,
    policy: JSON.stringify({
      Version: "2012-10-17",
      Statement: [
        {
          Effect: "Deny",
          Action: "ssm:GetParameter*",
          Resource: `arn:aws:ssm:*:*:parameter/${pulumi.getProject()}/*`,
        },
      ],
    }),
  })
  const profile = new aws.iam.InstanceProfile(
    name,
    { role: role.name },
    {
      dependsOn: [ssm, denySecrets],
    }
  )
  return { role, profile }
}
